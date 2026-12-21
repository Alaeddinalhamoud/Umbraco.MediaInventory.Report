namespace Umbraco.MediaInventory.Report.Models;

public sealed class MediaInventoryPageResult
{
    public IEnumerable<MediaInventoryItemDto> Items { get; set; } = Array.Empty<MediaInventoryItemDto>();
    public IReadOnlyList<MediaInventoryTypeCount> TypeCounts { get; set; } = Array.Empty<MediaInventoryTypeCount>();
    public int InUseTotal { get; set; }
    public int UnusedTotal { get; set; }
    public int DuplicateTotal { get; set; }
    public int DuplicateGroupTotal { get; set; }
    /// <summary>Unused copies in the whole library that can be removed while keeping one of each image.</summary>
    public int DuplicateRemovableTotal { get; set; }
    /// <summary>Storage used by the surplus copies, counting one file per group as the original.</summary>
    public long DuplicateSurplusBytes { get; set; }
    public long TotalFileSizeBytes { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int Total { get; set; }
    public MediaInventoryCacheInfo Cache { get; set; } = new();
}