using System.Text;
using Umbraco.MediaInventory.Report.Models;
using Umbraco.MediaInventory.Report.Services;
using Xunit;

namespace Umbraco.MediaInventory.Report.Tests.Services;

public sealed class DuplicateImageDetectorTests
{
    private readonly Dictionary<string, string> _files = new();
    private readonly List<string> _opened = [];

    [Fact]
    public void MarkDuplicates_MatchesFilesByContentWhateverTheirName()
    {
        var items = new[] { Image(1, "same"), Image(2, "same"), Image(3, "diff"), Image(4, "another size") };

        DuplicateImageDetector.MarkDuplicates(items, Open);

        Assert.Equal([2, 2, 0, 0], items.Select(item => item.DuplicateCount));
        Assert.Equal(items[0].ContentHash, items[1].ContentHash);
        Assert.NotEqual(items[0].ContentHash, items[2].ContentHash);
        Assert.DoesNotContain("/media/4.jpg", _opened);
    }

    [Fact]
    public void MarkDuplicates_OnlyComparesImages()
    {
        var items = new[] { Image(1, "same"), Image(2, "same") };
        items[1].Type = "File";

        DuplicateImageDetector.MarkDuplicates(items, Open);

        Assert.All(items, item => Assert.Equal(0, item.DuplicateCount));
    }

    [Fact]
    public void MarkDuplicates_ReusesHashesUntilTheItemChanges()
    {
        var previous = new[] { Image(1, "same"), Image(2, "same") };
        DuplicateImageDetector.MarkDuplicates(previous, Open);
        _opened.Clear();

        var items = new[] { Image(1, "same"), Image(2, "same") };
        items[1].UpdatedDate = DateTimeOffset.UnixEpoch.AddDays(1);
        DuplicateImageDetector.MarkDuplicates(items, Open, previous);

        Assert.Equal(["/media/2.jpg"], _opened);
        Assert.All(items, item => Assert.Equal(2, item.DuplicateCount));
    }

    [Fact]
    public void MarkDuplicates_SkipsMissingAndUnreadableFiles()
    {
        var items = new[] { Image(1, "same"), Image(2, "same"), Image(3, "same"), Image(4, "same") };
        _files.Remove("/media/3.jpg");
        var failed = new List<int>();

        DuplicateImageDetector.MarkDuplicates(
            items,
            url => url == "/media/4.jpg" ? throw new IOException("locked") : Open(url),
            onError: (item, _) => failed.Add(item.Id));

        Assert.Equal([2, 2, 0, 0], items.Select(item => item.DuplicateCount));
        Assert.Equal([4], failed);
    }

    [Fact]
    public void FindRemovableCopies_NeverReturnsUsedImagesAndAlwaysKeepsOne()
    {
        MediaInventoryItemDto Copy(int id, string hash, bool used, int day) => new()
        {
            Id = id, Type = "Image", ContentHash = hash, DuplicateCount = 2, HasReferences = used, CreatedDate = DateTimeOffset.UnixEpoch.AddDays(day)
        };

        var result = DuplicateImageDetector.FindRemovableCopies(
        [
            Copy(1, "one used", false, 1), Copy(2, "one used", true, 2), Copy(3, "one used", false, 3),
            Copy(4, "none used", false, 2), Copy(5, "none used", false, 1),
            Copy(6, "all used", true, 1), Copy(7, "all used", true, 2),
            new() { Id = 8, Type = "Image", ContentHash = "only one" }
        ]);

        Assert.Equal([(1, 2), (3, 2), (4, 5)], result.Select(pair => (pair.Copy.Id, pair.Kept.Id)));
    }

    private Stream? Open(string url)
    {
        _opened.Add(url);
        return _files.TryGetValue(url, out var content) ? new MemoryStream(Encoding.UTF8.GetBytes(content)) : null;
    }

    private MediaInventoryItemDto Image(int id, string content)
    {
        var url = $"/media/{id}.jpg";
        _files[url] = content;
        return new() { Id = id, Name = $"Image {id}", Type = "Image", Url = url, FileSizeBytes = content.Length, UpdatedDate = DateTimeOffset.UnixEpoch };
    }
}
