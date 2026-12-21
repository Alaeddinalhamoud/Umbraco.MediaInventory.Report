using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Hosting;
using Serilog;
using System.Text.Json;
using Umbraco.Cms.Core.IO;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.MediaInventory.Report.Models;

namespace Umbraco.MediaInventory.Report.Services;

public sealed class MediaInventoryService(IMemoryCache cache, IMediaService mediaService, IContentService contentService, ITrackedReferencesService trackedReferencesService, ILogger logger, IHostEnvironment? hostEnvironment = null, MediaFileManager? mediaFileManager = null) : IMediaInventoryService
{
    private const string CacheKey = "media-inventory:overview";
    private static readonly TimeSpan SevenDays = TimeSpan.FromDays(7);
    private static readonly JsonSerializerOptions SnapshotJsonOptions = new(JsonSerializerDefaults.Web);

    private readonly List<MediaInventoryItemDto> _catalogue = new();
    private readonly object _refreshLock = new();
    private readonly string? _snapshotPath = hostEnvironment is null
        ? null
        : Path.Combine(hostEnvironment.ContentRootPath, "App_Data", "MediaInventoryReport", "inventory.json");
    private MediaInventoryRefreshStatus _currentRefresh = new();

    public Task<MediaInventoryPageResult> GetPageAsync(MediaInventoryQuery query, CancellationToken cancellationToken = default)
    {
        var snapshot = GetOrCreateSnapshot();
        var page = Math.Max(1, query.Page);
        var pageSize = query.PageSize <= 0 ? 50 : Math.Min(query.PageSize, 250);

        var filtered = ApplyFilters(snapshot.Items, query);
        var sorted = ApplySort(filtered, query);

        // The type counts deliberately omit the media-type filter, allowing the UI to show
        // useful totals for every type while retaining the other filters.
        var summaryQuery = new MediaInventoryQuery
        {
            Search = query.Search,
            HasReferences = query.HasReferences,
            DuplicatesOnly = query.DuplicatesOnly
        };

        var typeCounts = ApplyFilters(snapshot.Items, summaryQuery)
            .GroupBy(item => item.Type, StringComparer.OrdinalIgnoreCase)
            .OrderBy(group => group.Key)
            .Select(group => new MediaInventoryTypeCount { Type = group.Key, Count = group.Count() })
            .ToList();

        // The headline totals only follow the search. The dashboard opens on "In use", and
        // applying that filter here would always report zero unused items.
        var searched = ApplyFilters(snapshot.Items, new MediaInventoryQuery { Search = query.Search }).ToList();
        var inUseTotal = searched.Count(item => item.HasReferences);
        var unusedTotal = searched.Count - inUseTotal;
        var totalFileSizeBytes = searched.Sum(item => item.FileSizeBytes);
        var duplicateGroups = searched.Where(item => item.DuplicateCount > 1).GroupBy(item => item.ContentHash).ToList();
        var total = sorted.Count;
        var skip = (page - 1) * pageSize;
        var items = sorted.Skip(skip).Take(pageSize).ToList();

        var result = new MediaInventoryPageResult
        {
            Items = items,
            TypeCounts = typeCounts,
            InUseTotal = inUseTotal,
            UnusedTotal = unusedTotal,
            DuplicateTotal = duplicateGroups.Sum(group => group.Count()),
            DuplicateGroupTotal = duplicateGroups.Count,
            DuplicateRemovableTotal = DuplicateImageDetector.FindRemovableCopies(snapshot.Items).Count,
            DuplicateSurplusBytes = duplicateGroups.Sum(group => (group.Count() - 1) * group.First().FileSizeBytes),
            TotalFileSizeBytes = totalFileSizeBytes,
            Page = page,
            PageSize = pageSize,
            Total = total,
            Cache = new MediaInventoryCacheInfo
            {
                Status = _currentRefresh.IsRunning ? "refreshing" : "valid",
                GeneratedAt = snapshot.GeneratedAt,
                ExpiresAt = snapshot.GeneratedAt.Add(SevenDays)
            }
        };

        return Task.FromResult(result);
    }

    public Task<IReadOnlyList<MediaInventoryItemDto>> GetDuplicatesAsync(int mediaId, CancellationToken cancellationToken = default)
    {
        var items = GetOrCreateSnapshot().Items;
        var hash = items.FirstOrDefault(item => item.Id == mediaId)?.ContentHash;

        IReadOnlyList<MediaInventoryItemDto> copies = hash is null
            ? []
            : items.Where(item => item.ContentHash == hash && item.Id != mediaId).OrderBy(item => item.Name).ToList();

        return Task.FromResult(copies);
    }

    public async Task<IReadOnlyList<MediaInventoryReferenceDto>> GetReferencesAsync(int mediaId, CancellationToken cancellationToken = default)
    {
        GetOrCreateSnapshot();
        if (!_catalogue.Any(item => item.Id == mediaId))
            return Array.Empty<MediaInventoryReferenceDto>();

        var media = mediaService.GetById(mediaId);

        if (media is null || media.Trashed)
            return Array.Empty<MediaInventoryReferenceDto>();

        const int pageSize = 1_000;
        long skip = 0;
        var references = new List<MediaInventoryReferenceDto>();

        do
        {
            cancellationToken.ThrowIfCancellationRequested();

            // The dashboard summary uses a batched key lookup for speed.  The expanded
            // panel must query the actual relations instead of inventing sample nodes.
            var attempt = await trackedReferencesService.GetPagedRelationsForItemAsync(
                media.Key, UmbracoObjectTypes.Media, skip, pageSize, filterMustBeIsDependency: true);
            if (!attempt.Success || attempt.Result is null)
                break;

            var page = attempt.Result;
            var relations = page.Items.ToList();

            foreach (var relation in relations)
            {
                cancellationToken.ThrowIfCancellationRequested();

                var content = contentService.GetById(relation.NodeKey);
                if (content is not null)
                {
                    references.Add(new MediaInventoryReferenceDto
                    {
                        Id = content.Id,
                        Name = content.Name ?? relation.NodeName ?? string.Empty,
                        NodeType = "Content",
                        Path = content.Path,
                        // Umbraco 17 workspaces are addressed by the content key, not
                        // by the legacy numeric /content/{id} route.
                        Url = $"/umbraco/section/content/workspace/document/edit/{content.Key.ToString().ToLowerInvariant()}/invariant/view/content"
                    });
                    continue;
                }

                var relatedMedia = mediaService.GetById(relation.NodeKey);
                references.Add(new MediaInventoryReferenceDto
                {
                    Id = relatedMedia?.Id ?? 0,
                    Name = relatedMedia?.Name ?? relation.NodeName ?? string.Empty,
                    NodeType = relatedMedia is null ? relation.NodeType ?? string.Empty : "Media",
                    Path = relatedMedia?.Path ?? string.Empty,
                    Url = relatedMedia is null ? string.Empty : $"/umbraco/section/media/workspace/media/edit/{relatedMedia.Key.ToString().ToLowerInvariant()}"
                });
            }

            skip += relations.Count;
            if (relations.Count == 0 || skip >= page.Total)
                break;
        } while (true);

        return references;
    }

    public Task<MediaInventoryRefreshStatus> TriggerRefreshAsync(CancellationToken cancellationToken = default)
    {
        lock (_refreshLock)
        {
            if (_currentRefresh.IsRunning)
            {
                logger.Information("Media inventory refresh was requested while a refresh is already running. Started at {StartedAt}; processed {Processed}/{Total}.", _currentRefresh.StartedAt, _currentRefresh.Processed, _currentRefresh.Total);
                return Task.FromResult(_currentRefresh);
            }

            try
            {
                _currentRefresh = new MediaInventoryRefreshStatus
                {
                    IsRunning = true,
                    Status = "running",
                    Processed = 0,
                    // The exact total is not known without a second full scan.  For large
                    // libraries we deliberately avoid that extra million-row traversal.
                    Total = 0,
                    StartedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow,
                    Message = "Refreshing Media Inventory..."
                };

                logger.Information("Starting streamed media inventory refresh.");
                _ = Task.Run(async () => await RefreshInventoryAsync(cancellationToken), CancellationToken.None);

                return Task.FromResult(_currentRefresh);
            }
            catch (Exception ex)
            {
                logger.Error(ex, "Failed to start the media inventory refresh job.");

                _currentRefresh = new MediaInventoryRefreshStatus
                {
                    IsRunning = false,
                    Status = "failed",
                    Message = "Refresh failed to start."
                };

                return Task.FromResult(_currentRefresh);
            }
        }
    }

    public Task<MediaInventoryRefreshStatus> GetRefreshStatusAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(_currentRefresh);

    public Task<bool> MoveToTrashAsync(int mediaId, CancellationToken cancellationToken = default)
    {
        GetOrCreateSnapshot();

        var inventoryItem = _catalogue.FirstOrDefault(item => item.Id == mediaId);

        if (inventoryItem?.ReferenceCount > 0)
        {
            logger.Warning("Media inventory trash request rejected because media {MediaId} is still in use by {ReferenceCount} item(s).", mediaId, inventoryItem.ReferenceCount);
            return Task.FromResult(false);
        }

        var media = mediaService.GetById(mediaId);

        if (media is null || media.Trashed)
        {
            logger.Warning("Media inventory trash request ignored because media {MediaId} was not found or is already trashed.", mediaId);
            return Task.FromResult(false);
        }

        // Use Umbraco's supported recycle-bin operation; never manipulate CMS tables directly.
        mediaService.MoveToRecycleBin(media, -1); // system user; controller authorization gates this operation

        logger.Information("Media {MediaId} ({MediaName}) was moved to the recycle bin from Media Inventory.", mediaId, media.Name);

        _catalogue.RemoveAll(item => item.Id == mediaId);
        cache.Remove(CacheKey);
        DeletePersistedSnapshot();

        _currentRefresh = new MediaInventoryRefreshStatus
        {
            IsRunning = false,
            Status = "stale",
            Message = "Inventory changed after media update. Please refresh.",
            UpdatedAt = DateTimeOffset.UtcNow
        };

        return Task.FromResult(true);
    }

    public Task<IReadOnlyList<MediaInventoryItemDto>> GetRemovableDuplicatesAsync(int? mediaId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<MediaInventoryItemDto>>(FindRemovableCopies(mediaId).Select(pair => pair.Copy).ToList());

    public Task<MediaInventoryDuplicateTrashResult> TrashDuplicatesAsync(int? mediaId, int userId, CancellationToken cancellationToken = default)
    {
        var result = new MediaInventoryDuplicateTrashResult();
        var removedIds = new HashSet<int>();

        try
        {
            foreach (var (copy, kept) in FindRemovableCopies(mediaId))
            {
                cancellationToken.ThrowIfCancellationRequested();

                // The inventory can be days old, so check both files and the references again
                // before moving anything.
                var media = GetUnchangedMedia(copy);
                if (media is null || GetUnchangedMedia(kept) is null || GetUsedMediaKeys([copy.Key]).Count > 0)
                {
                    logger.Information("Duplicate media {MediaId} was not removed because it or the copy to keep has changed since the inventory was generated.", copy.Id);
                    result.Skipped++;
                    continue;
                }

                if (!mediaService.MoveToRecycleBin(media, userId).Success)
                {
                    logger.Warning("Duplicate media {MediaId} could not be moved to the recycle bin.", copy.Id);
                    result.Skipped++;
                    continue;
                }

                logger.Information("Duplicate media {MediaId} ({MediaName}) was moved to the recycle bin. Media {KeptMediaId} has the same file and was kept.", copy.Id, copy.Name, kept.Id);
                removedIds.Add(copy.Id);
                result.Removed++;
            }
        }
        finally
        {
            RemoveFromSnapshot(removedIds);
        }

        return Task.FromResult(result);
    }

    public async Task<Stream> ExportCsvAsync(MediaInventoryExportRequest request, CancellationToken cancellationToken = default)
    {
        var query = new MediaInventoryQuery
        {
            Page = request.Page,
            PageSize = request.PageSize,
            Search = request.Search,
            MediaType = request.MediaType,
            HasReferences = request.HasReferences,
            DuplicatesOnly = request.DuplicatesOnly,
            SortBy = request.SortBy,
            SortDirection = request.SortDirection
        };

        var page = await GetPageAsync(query, cancellationToken);
        var stream = new MemoryStream();
        await using var writer = new StreamWriter(stream, new System.Text.UTF8Encoding(false), 1024, leaveOpen: true);

        await writer.WriteLineAsync("Id,Name,Type,Url,HasReferences,ReferenceCount,DuplicateCount");

        foreach (var item in page.Items ?? [])
        {
            cancellationToken.ThrowIfCancellationRequested();

            await writer.WriteLineAsync($"{item.Id},{EscapeCsv(item.Name)},{EscapeCsv(item.Type)},{EscapeCsv(item.Url)},{item.HasReferences},{item.ReferenceCount},{item.DuplicateCount}");
        }

        await writer.FlushAsync(cancellationToken);
        stream.Position = 0;

        return stream;
    }

    #region Helpers
    private IEnumerable<(MediaInventoryItemDto Copy, MediaInventoryItemDto Kept)> FindRemovableCopies(int? mediaId)
    {
        IEnumerable<MediaInventoryItemDto> items = GetOrCreateSnapshot().Items;

        if (mediaId is not null)
        {
            var hash = items.FirstOrDefault(item => item.Id == mediaId)?.ContentHash;
            items = hash is null ? [] : items.Where(item => item.ContentHash == hash);
        }

        return DuplicateImageDetector.FindRemovableCopies(items);
    }

    private IMedia? GetUnchangedMedia(MediaInventoryItemDto item)
    {
        var media = mediaService.GetById(item.Key);

        return media is not null
            && !media.Trashed
            && GetMediaUrl(media) == item.Url
            && new DateTimeOffset(media.UpdateDate) == item.UpdatedDate
                ? media
                : null;
    }

    /// <summary>Takes trashed items out of the inventory, so the dashboard is right without a full refresh.</summary>
    private void RemoveFromSnapshot(ISet<int> mediaIds)
    {
        if (mediaIds.Count == 0) return;

        var current = GetOrCreateSnapshot();
        var snapshot = new MediaInventorySnapshot
        {
            GeneratedAt = current.GeneratedAt,
            Items = current.Items.Where(item => !mediaIds.Contains(item.Id)).ToList()
        };

        foreach (var group in snapshot.Items.Where(item => item.DuplicateCount > 0).GroupBy(item => item.ContentHash))
        {
            var copies = group.ToList();
            foreach (var copy in copies)
                copy.DuplicateCount = copies.Count > 1 ? copies.Count : 0;
        }

        _catalogue.RemoveAll(item => mediaIds.Contains(item.Id));
        cache.Set(CacheKey, snapshot, CreateCacheEntryOptions());
        PersistSnapshot(snapshot);
    }

    private static IEnumerable<MediaInventoryItemDto> ApplyFilters(IEnumerable<MediaInventoryItemDto> items, MediaInventoryQuery query)
    {
        var result = items.AsEnumerable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            result = result.Where(x => x.Name.Contains(term, StringComparison.OrdinalIgnoreCase) || x.Id.ToString().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.MediaType))
            result = result.Where(x => x.Type.Equals(query.MediaType, StringComparison.OrdinalIgnoreCase));

        if (query.HasReferences.HasValue)
            result = result.Where(x => x.HasReferences == query.HasReferences.Value);

        if (query.DuplicatesOnly)
            result = result.Where(x => x.DuplicateCount > 1);

        return result;
    }

    private static List<MediaInventoryItemDto> ApplySort(IEnumerable<MediaInventoryItemDto> items, MediaInventoryQuery query)
    {
        var sortDirection = query.SortDirection.Equals("desc", StringComparison.OrdinalIgnoreCase) ? "desc" : "asc";

        return query.SortBy switch
        {
            "type" => sortDirection == "desc"
                ? items.OrderByDescending(x => x.Type).ThenByDescending(x => x.Name).ToList()
                : items.OrderBy(x => x.Type).ThenBy(x => x.Name).ToList(),
            "references" => sortDirection == "desc"
                ? items.OrderByDescending(x => x.ReferenceCount).ThenBy(x => x.Name).ToList()
                : items.OrderBy(x => x.ReferenceCount).ThenBy(x => x.Name).ToList(),
            // Keeps the copies of one image next to each other, largest groups first.
            "duplicates" => items.OrderByDescending(x => x.DuplicateCount).ThenBy(x => x.ContentHash).ThenBy(x => x.Name).ToList(),
            "createdDate" => sortDirection == "desc"
                ? items.OrderByDescending(x => x.CreatedDate).ThenBy(x => x.Name).ToList()
                : items.OrderBy(x => x.CreatedDate).ThenBy(x => x.Name).ToList(),
            _ => sortDirection == "desc"
                ? items.OrderByDescending(x => x.Name).ToList()
                : items.OrderBy(x => x.Name).ToList()
        };
    }

    private MediaInventorySnapshot GetOrCreateSnapshot()
    {
        if (cache.TryGetValue(CacheKey, out MediaInventorySnapshot? snapshot) && snapshot is not null)
            return snapshot;

        snapshot = LoadPersistedSnapshot();

        if (snapshot is not null)
        {
            _catalogue.Clear();
            _catalogue.AddRange(snapshot.Items);
            cache.Set(CacheKey, snapshot, CreateCacheEntryOptions());
            return snapshot;
        }

        // A cold inventory must not make the dashboard request wait for every
        // media item and tracked-reference lookup. The refresh job creates the
        // first snapshot in the background instead.
        TriggerRefreshAsync().GetAwaiter().GetResult();
        return new MediaInventorySnapshot();
    }

    private static MemoryCacheEntryOptions CreateCacheEntryOptions() => new()
    {
        AbsoluteExpirationRelativeToNow = SevenDays,
        SlidingExpiration = TimeSpan.FromHours(12)
    };

    private MediaInventorySnapshot? LoadPersistedSnapshot()
    {
        if (string.IsNullOrWhiteSpace(_snapshotPath) || !System.IO.File.Exists(_snapshotPath))
            return null;

        try
        {
            using var stream = System.IO.File.OpenRead(_snapshotPath);
            return JsonSerializer.Deserialize<MediaInventorySnapshot>(stream, SnapshotJsonOptions);
        }
        catch (Exception ex) when (ex is IOException or JsonException)
        {
            logger.Warning(ex, "Unable to read persisted media inventory snapshot. A new inventory will be generated.");
            return null;
        }
    }

    private void PersistSnapshot(MediaInventorySnapshot snapshot)
    {
        if (string.IsNullOrWhiteSpace(_snapshotPath))
            return;

        try
        {
            var directory = Path.GetDirectoryName(_snapshotPath)!;
            Directory.CreateDirectory(directory);
            var temporaryPath = _snapshotPath + ".tmp";

            using (var stream = System.IO.File.Create(temporaryPath))
                JsonSerializer.Serialize(stream, snapshot, SnapshotJsonOptions);

            System.IO.File.Move(temporaryPath, _snapshotPath, overwrite: true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.Warning(ex, "Unable to persist media inventory snapshot. The in-memory snapshot remains available.");
        }
    }

    private void DeletePersistedSnapshot()
    {
        if (string.IsNullOrWhiteSpace(_snapshotPath) || !System.IO.File.Exists(_snapshotPath))
            return;

        try
        {
            System.IO.File.Delete(_snapshotPath);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.Warning(ex, "Unable to remove persisted media inventory snapshot after a media update.");
        }
    }

    private async Task RefreshInventoryAsync(CancellationToken cancellationToken)
    {
        try
        {
            // GetPagedDescendants returns its total without enumerating every
            // descendant. This makes the progress indicator meaningful without
            // adding a second full-library scan.
            _currentRefresh.Total = GetMediaCount(cancellationToken);
            _currentRefresh.Percentage = 0;
            _currentRefresh.Message = "Preparing media inventory...";
            _currentRefresh.UpdatedAt = DateTimeOffset.UtcNow;

            var snapshot = BuildSnapshot(cancellationToken, processed =>
            {
                _currentRefresh.Processed = processed;
                _currentRefresh.Percentage = _currentRefresh.Total == 0
                    ? 0
                    : Math.Min(99, (int)Math.Floor(processed * 100d / _currentRefresh.Total));
                _currentRefresh.UpdatedAt = DateTimeOffset.UtcNow;
                _currentRefresh.Message = $"Processing media: {processed:N0}";
                logger.Information("Media inventory refresh progress: {Processed:N0} records.", processed);
            });

            cache.Set(CacheKey, snapshot, CreateCacheEntryOptions());
            PersistSnapshot(snapshot);

            _currentRefresh = new MediaInventoryRefreshStatus
            {
                IsRunning = false,
                Status = "completed",
                Processed = snapshot.Items.Count,
                Total = snapshot.Items.Count,
                Percentage = 100,
                StartedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
                Message = "Inventory refreshed successfully."
            };

            logger.Information("Media inventory refresh completed successfully. Processed {Total} records.", snapshot.Items.Count);
        }
        catch (OperationCanceledException)
        {
            logger.Warning("Media inventory refresh was cancelled after {Processed} records.", _currentRefresh.Processed);

            _currentRefresh = new MediaInventoryRefreshStatus
            {
                IsRunning = false,
                Status = "cancelled",
                Message = "Refresh cancelled.",
                UpdatedAt = DateTimeOffset.UtcNow
            };
        }
        catch (Exception ex)
        {
            logger.Error(ex, "Failed to refresh media inventory.");

            _currentRefresh = new MediaInventoryRefreshStatus
            {
                IsRunning = false,
                Status = "failed",
                Message = "Refresh failed. Previous cache remains active.",
                UpdatedAt = DateTimeOffset.UtcNow
            };
        }
    }

    private MediaInventorySnapshot BuildSnapshot(CancellationToken cancellationToken = default, Action<int>? reportProgress = null)
    {
        // Do not materialize IMedia or its keys for the entire library. A site with a
        // million assets is processed in small, bounded batches instead.

        // Tracked-reference lookups are database calls.  Keep this aligned with
        // the reference-service page size so a 10,000-item library needs about
        // ten lookups rather than one hundred, while memory remains bounded.
        const int batchSize = 1_000;
        var items = new List<MediaInventoryItemDto>();
        var batch = new List<IMedia>(batchSize);
        var processed = 0;

        foreach (var media in GetAllMedia() ?? [])
        {
            cancellationToken.ThrowIfCancellationRequested();

            if (media.Trashed) continue;

            batch.Add(media);

            if (batch.Count == batchSize)
            {
                AddBatchToSnapshot(batch, items);
                processed += batch.Count;
                reportProgress?.Invoke(processed);
                batch.Clear();
            }
        }

        if (batch.Count > 0)
        {
            AddBatchToSnapshot(batch, items);
            processed += batch.Count;
            reportProgress?.Invoke(processed);
        }

        MarkDuplicateImages(items, cancellationToken);

        _catalogue.Clear();
        _catalogue.AddRange(items);

        return new MediaInventorySnapshot
        {
            GeneratedAt = DateTimeOffset.UtcNow,
            Items = items
        };
    }

    private void MarkDuplicateImages(IReadOnlyCollection<MediaInventoryItemDto> items, CancellationToken cancellationToken)
    {
        if (mediaFileManager is null) return;

        var fileSystem = mediaFileManager.FileSystem;
        var previousItems = _catalogue.Count > 0 ? _catalogue.ToList() : LoadPersistedSnapshot()?.Items;

        DuplicateImageDetector.MarkDuplicates(
            items,
            url =>
            {
                var path = fileSystem.GetRelativePath(url);
                return fileSystem.FileExists(path) ? fileSystem.OpenFile(path) : null;
            },
            previousItems,
            (item, ex) => logger.Warning(ex, "Unable to read media {MediaId} while looking for duplicate images.", item.Id),
            cancellationToken);
    }

    private void AddBatchToSnapshot(IReadOnlyCollection<IMedia> mediaBatch, ICollection<MediaInventoryItemDto> destination)
    {
        var usedMediaKeys = GetUsedMediaKeys(mediaBatch.Select(media => media.Key));

        foreach (var media in mediaBatch ?? [])
            destination.Add(MapMedia(media, usedMediaKeys));
    }

    private IEnumerable<IMedia> GetAllMedia()
    {
        const int pageSize = 500;

        foreach (var root in mediaService.GetRootMedia() ?? [])
        {
            yield return root;

            long pageIndex = 0;
            long totalRecords;

            do
            {
                var descendants = mediaService.GetPagedDescendants(root.Id, pageIndex, pageSize, out totalRecords);

                foreach (var descendant in descendants ?? [])
                    yield return descendant;

                pageIndex++;

            } while (pageIndex * pageSize < totalRecords);
        }
    }

    private int GetMediaCount(CancellationToken cancellationToken)
    {
        const int countPageSize = 1;
        long total = 0;

        foreach (var root in mediaService.GetRootMedia() ?? [])
        {
            cancellationToken.ThrowIfCancellationRequested();
            total++;

            // Only one row is requested; totalRecords contains the complete
            // descendant count for this root.
            _ = mediaService.GetPagedDescendants(root.Id, 0, countPageSize, out var descendants);
            total = Math.Min(int.MaxValue, total + descendants);
        }

        return (int)total;
    }

    private static MediaInventoryItemDto MapMedia(IMedia media, ISet<Guid> usedMediaKeys)
    {
        var alias = media.ContentType.Alias;
        var type = GetMediaType(alias);
        var url = GetMediaUrl(media);
        var referenceCount = usedMediaKeys.Contains(media.Key) ? 1 : 0;

        return new MediaInventoryItemDto
        {
            Id = media.Id,
            Key = media.Key,
            Name = media.Name ?? string.Empty,
            Type = type,
            Url = url,
            FileSizeBytes = media.GetValue<long?>("umbracoBytes") ?? 0,
            HasReferences = referenceCount > 0,
            ReferenceCount = referenceCount,
            Path = media.Path,
            CreatedDate = new DateTimeOffset(media.CreateDate),
            UpdatedDate = new DateTimeOffset(media.UpdateDate)
        };
    }

    private ISet<Guid> GetUsedMediaKeys(IEnumerable<Guid> mediaKeys)
    {
        var requestedKeys = mediaKeys.ToHashSet();

        if (requestedKeys.Count == 0)
            return new HashSet<Guid>();

        var usedKeys = new HashSet<Guid>();
        const long pageSize = 1_000;
        long skip = 0;

        while (skip < requestedKeys.Count)
        {
            var result = trackedReferencesService
                .GetPagedKeysWithDependentReferencesAsync(requestedKeys, Umbraco.Cms.Core.Constants.ObjectTypes.Media, skip, pageSize)
                .GetAwaiter()
                .GetResult();

            var pageItems = result.Items.ToList();

            if (pageItems.Count == 0)
                break;

            usedKeys.UnionWith(pageItems);
            skip += pageItems.Count;
        }

        return usedKeys;
    }

    private static string GetMediaType(string alias) =>
        alias switch
        {
            var v when v.Contains("image", StringComparison.OrdinalIgnoreCase) || v.Contains("svg", StringComparison.OrdinalIgnoreCase) => "Image",
            var v when v.Contains("video", StringComparison.OrdinalIgnoreCase) => "Video",
            var v when v.Contains("audio", StringComparison.OrdinalIgnoreCase) => "Audio",
            var v when v.Contains("folder", StringComparison.OrdinalIgnoreCase) => "Folder",
            _ => "File"
        };

    private static string GetMediaUrl(IMedia media)
    {
        var value = media.GetValue<string>("umbracoFile");

        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

        if (!value.TrimStart().StartsWith('{')) return value;

        try
        {
            using var document = JsonDocument.Parse(value);

            return document.RootElement.TryGetProperty("src", out var src)
                ? src.GetString() ?? string.Empty
                : document.RootElement.TryGetProperty("url", out var url) ? url.GetString() ?? string.Empty : string.Empty;
        }
        catch (JsonException)
        {
            return string.Empty;
        }
    }

    private static string EscapeCsv(string value)
    {
        var escaped = value.Replace("\"", "\"\"");
        return escaped.Contains(',') || escaped.Contains('"') || escaped.Contains('\n') || escaped.Contains('\r')
            ? $"\"{escaped}\""
            : escaped;
    }
    #endregion
}
