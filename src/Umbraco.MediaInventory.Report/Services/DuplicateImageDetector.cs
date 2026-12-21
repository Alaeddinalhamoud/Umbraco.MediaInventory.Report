using System.Security.Cryptography;
using Umbraco.MediaInventory.Report.Models;

namespace Umbraco.MediaInventory.Report.Services;

/// <summary>
/// Finds images whose files are byte-for-byte identical, whatever they are called.
/// Resized or re-saved copies of the same picture are different files and are not matched.
/// </summary>
public static class DuplicateImageDetector
{
    /// <summary>Sets <see cref="MediaInventoryItemDto.ContentHash"/> and <see cref="MediaInventoryItemDto.DuplicateCount"/> on every item.</summary>
    /// <param name="items">The complete inventory.</param>
    /// <param name="openFile">Opens the file behind a media URL, or returns null when it is missing.</param>
    /// <param name="previousItems">The last inventory. Hashes of files that have not changed since are reused instead of read again.</param>
    /// <param name="onError">Called for a file that cannot be read. It is left out of the comparison.</param>
    public static void MarkDuplicates(
        IReadOnlyCollection<MediaInventoryItemDto> items,
        Func<string, Stream?> openFile,
        IEnumerable<MediaInventoryItemDto>? previousItems = null,
        Action<MediaInventoryItemDto, Exception>? onError = null,
        CancellationToken cancellationToken = default)
    {
        var knownHashes = new Dictionary<int, MediaInventoryItemDto>();
        foreach (var previous in previousItems ?? [])
            if (previous.ContentHash is not null)
                knownHashes[previous.Id] = previous;

        foreach (var item in items)
        {
            item.ContentHash = null;
            item.DuplicateCount = 0;
        }

        // Identical files have identical sizes, so only files that share a size are read.
        var candidates = items
            .Where(item => item.Type == "Image" && item.FileSizeBytes > 0 && item.Url.Length > 0)
            .GroupBy(item => item.FileSizeBytes)
            .Where(group => group.Skip(1).Any());

        foreach (var candidate in candidates.SelectMany(group => group))
        {
            cancellationToken.ThrowIfCancellationRequested();

            if (knownHashes.TryGetValue(candidate.Id, out var known)
                && known.Url == candidate.Url
                && known.FileSizeBytes == candidate.FileSizeBytes
                && known.UpdatedDate == candidate.UpdatedDate)
            {
                candidate.ContentHash = known.ContentHash;
                continue;
            }

            try
            {
                using var stream = openFile(candidate.Url);
                if (stream is not null)
                    candidate.ContentHash = Convert.ToHexString(SHA256.HashData(stream));
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                onError?.Invoke(candidate, ex);
            }
        }

        foreach (var group in items.Where(item => item.ContentHash is not null).GroupBy(item => item.ContentHash))
        {
            var copies = group.ToList();
            if (copies.Count < 2) continue;

            foreach (var copy in copies)
                copy.DuplicateCount = copies.Count;
        }
    }

    /// <summary>
    /// Pairs every copy that can be removed with the copy that is kept. Only unused copies are returned.
    /// The kept copy is one that is in use or, when none is, the oldest.
    /// </summary>
    public static IReadOnlyList<(MediaInventoryItemDto Copy, MediaInventoryItemDto Kept)> FindRemovableCopies(IEnumerable<MediaInventoryItemDto> items) =>
        items
            .Where(item => item.DuplicateCount > 1 && item.ContentHash is not null)
            .GroupBy(item => item.ContentHash)
            .SelectMany(group =>
            {
                var kept = group.OrderByDescending(item => item.HasReferences).ThenBy(item => item.CreatedDate).ThenBy(item => item.Id).First();
                return group.Where(item => !item.HasReferences && item != kept).Select(item => (item, kept));
            })
            .ToList();
}
