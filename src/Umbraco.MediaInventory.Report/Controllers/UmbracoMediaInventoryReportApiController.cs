using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Reflection;
using Umbraco.Cms.Core.Security;
using Umbraco.Cms.Core.Security.Authorization;
using Umbraco.Cms.Web.Common.Authorization;
using Umbraco.Extensions;
using Umbraco.MediaInventory.Report.Models;
using Umbraco.MediaInventory.Report.Services;

namespace Umbraco.MediaInventory.Report.Controllers;

[ApiVersion("1.0")]
[ApiExplorerSettings(GroupName = "Umbraco.MediaInventory.Report")]
public class UmbracoMediaInventoryReportApiController(IMediaInventoryService mediaInventoryService, IAuthorizationService authorizationService, IBackOfficeSecurityAccessor backOfficeSecurityAccessor) : UmbracoMediaInventoryReportApiControllerBase
{

    [HttpGet("ping")]
    [ProducesResponseType<string>(StatusCodes.Status200OK)]
    public string Ping() => "Pong";

    [HttpGet("package/version")]
    [AllowAnonymous]
    [ProducesResponseType<string>(StatusCodes.Status200OK)]
    public string GetPackageVersion()
    {
        var version = typeof(UmbracoMediaInventoryReportApiController).Assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
        ?? typeof(UmbracoMediaInventoryReportApiController).Assembly.GetName().Version?.ToString()
        ?? "unknown";

        return version.Split('+', 2)[0];
    }

    [HttpGet("media-inventory")]
    [ProducesResponseType(typeof(MediaInventoryPageResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<MediaInventoryPageResult>> GetInventory([FromQuery] MediaInventoryQuery query, CancellationToken cancellationToken)
    {
        if (query.Page <= 0) query.Page = 1;
        if (query.PageSize <= 0 || query.PageSize > 250) query.PageSize = 50;

        var result = await mediaInventoryService.GetPageAsync(query, cancellationToken);
        return Ok(result);
    }

    [HttpGet("media-inventory/{mediaId:int}/references")]
    [ProducesResponseType(typeof(IReadOnlyList<MediaInventoryReferenceDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MediaInventoryReferenceDto>>> GetReferences(int mediaId, CancellationToken cancellationToken) =>
        Ok(await mediaInventoryService.GetReferencesAsync(mediaId, cancellationToken));

    [HttpGet("media-inventory/{mediaId:int}/duplicates")]
    [ProducesResponseType(typeof(IReadOnlyList<MediaInventoryItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MediaInventoryItemDto>>> GetDuplicates(int mediaId, CancellationToken cancellationToken) =>
        Ok(await mediaInventoryService.GetDuplicatesAsync(mediaId, cancellationToken));

    [HttpPost("media-inventory/refresh")]
    [ProducesResponseType(typeof(MediaInventoryRefreshStatus), StatusCodes.Status200OK)]
    public async Task<ActionResult<MediaInventoryRefreshStatus>> RefreshInventory(CancellationToken cancellationToken) =>
        Ok(await mediaInventoryService.TriggerRefreshAsync(cancellationToken));

    [HttpGet("media-inventory/refresh/status")]
    [ProducesResponseType(typeof(MediaInventoryRefreshStatus), StatusCodes.Status200OK)]
    public async Task<ActionResult<MediaInventoryRefreshStatus>> GetRefreshStatus(CancellationToken cancellationToken) =>
         Ok(await mediaInventoryService.GetRefreshStatusAsync(cancellationToken));

    [HttpPost("media-inventory/export")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportCsv([FromBody] MediaInventoryExportRequest request, CancellationToken cancellationToken)
    {
        var stream = await mediaInventoryService.ExportCsvAsync(request, cancellationToken);

        return File(stream, "text/csv; charset=utf-8", $"media-inventory-{DateTime.UtcNow:yyyyMMddHHmmss}.csv");
    }

    /// <summary>Moves the unused copies of one image, or of every image when no ID is given, to the media recycle bin.</summary>
    [HttpPost("media-inventory/duplicates/trash")]
    [Authorize(Policy = AuthorizationPolicies.SectionAccessMedia)]
    [ProducesResponseType(typeof(MediaInventoryDuplicateTrashResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<MediaInventoryDuplicateTrashResult>> TrashDuplicates([FromQuery] int? mediaId, CancellationToken cancellationToken)
    {
        // A running refresh would put the removed items back into the inventory when it finishes.
        if ((await mediaInventoryService.GetRefreshStatusAsync(cancellationToken)).IsRunning)
            return Conflict();

        var copies = await mediaInventoryService.GetRemovableDuplicatesAsync(mediaId, cancellationToken);
        if (copies.Count == 0)
            return Ok(new MediaInventoryDuplicateTrashResult());

        // Respects the media start nodes of the current user.
        var authorization = await authorizationService.AuthorizeResourceAsync(
            User, MediaPermissionResource.WithKeys(copies.Select(copy => copy.Key)), AuthorizationPolicies.MediaPermissionByResource);
        if (!authorization.Succeeded)
            return Forbid();

        var userId = backOfficeSecurityAccessor.BackOfficeSecurity?.CurrentUser?.Id ?? Umbraco.Cms.Core.Constants.Security.SuperUserId;
        return Ok(await mediaInventoryService.TrashDuplicatesAsync(mediaId, userId, cancellationToken));
    }

    [HttpPost("media-inventory/{mediaId:int}/trash")]
    [ProducesResponseType(typeof(MediaInventoryTrashResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<MediaInventoryTrashResult>> MoveToTrash(int mediaId, CancellationToken cancellationToken)
    {
        var success = await mediaInventoryService.MoveToTrashAsync(mediaId, cancellationToken);

        if (!success)
            return NotFound(new MediaInventoryTrashResult { Success = false, MediaId = mediaId, Name = string.Empty });

        return Ok(new MediaInventoryTrashResult { Success = true, MediaId = mediaId, Name = "media" });
    }
}
