namespace Umbraco.MediaInventory.Report.Models;

public sealed class MediaInventoryItemDto
{
    public int Id { get; set; }
    public Guid Key { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public bool HasReferences { get; set; }
    public int ReferenceCount { get; set; }
    /// <summary>SHA-256 of the file. Only set for images that share a file size with another image.</summary>
    public string? ContentHash { get; set; }
    /// <summary>How many images in the library have exactly this file, including this one. 0 when there is no other copy.</summary>
    public int DuplicateCount { get; set; }
    public string? Path { get; set; }
    public DateTimeOffset? CreatedDate { get; set; }
    public DateTimeOffset? UpdatedDate { get; set; }
}
