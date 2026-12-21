namespace Umbraco.MediaInventory.Report.Models;

public sealed class MediaInventoryDuplicateTrashResult
{
    /// <summary>Copies moved to the media recycle bin.</summary>
    public int Removed { get; set; }
    /// <summary>Copies left alone because they, or the copy that would be kept, changed since the inventory was generated.</summary>
    public int Skipped { get; set; }
}
