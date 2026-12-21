using Umbraco.MediaInventory.Report.Models;

namespace Umbraco.MediaInventory.Report.Services;

public interface IMediaInventoryService
{
    Task<MediaInventoryPageResult> GetPageAsync(MediaInventoryQuery query, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MediaInventoryReferenceDto>> GetReferencesAsync(int mediaId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<MediaInventoryItemDto>> GetDuplicatesAsync(int mediaId, CancellationToken cancellationToken = default);
    Task<MediaInventoryRefreshStatus> TriggerRefreshAsync(CancellationToken cancellationToken = default);
    Task<MediaInventoryRefreshStatus> GetRefreshStatusAsync(CancellationToken cancellationToken = default);
    Task<bool> MoveToTrashAsync(int mediaId, CancellationToken cancellationToken = default);
    /// <summary>The unused copies that <see cref="TrashDuplicatesAsync"/> would remove, for one image or for the whole library.</summary>
    Task<IReadOnlyList<MediaInventoryItemDto>> GetRemovableDuplicatesAsync(int? mediaId, CancellationToken cancellationToken = default);
    /// <summary>Moves unused copies to the media recycle bin. One of each image is always kept.</summary>
    Task<MediaInventoryDuplicateTrashResult> TrashDuplicatesAsync(int? mediaId, int userId, CancellationToken cancellationToken = default);
    Task<Stream> ExportCsvAsync(MediaInventoryExportRequest request, CancellationToken cancellationToken = default);
}
