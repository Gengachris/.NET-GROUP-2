using System.Security.Claims;
using InsuranceClaims.Data;
using InsuranceClaims.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsuranceClaims.Controller
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class NoticesController : ControllerBase
    {

        private readonly InsuranceDbContext _db;
        public NoticesController(InsuranceDbContext db)
        {
            _db = db;
        }
        [HttpGet]
        public async Task<IActionResult> List()
        {
            var userId = CurrentUserId();
            var rows = await _db.Notices
                .Where(row => row.userId == userId)
                .OrderByDescending(row => row.createdAt)
                .ThenByDescending(row => row.noticeId)
                .ToListAsync();
            return Ok(rows.Select(ToItem));
        }
        [HttpGet("unread")]
        public async Task<IActionResult> Unread()
        {
            var userId = CurrentUserId();
            var count = await _db.Notices.CountAsync(row => row.userId == userId && !row.isRead);
            return Ok(new NoticeCount { unread = count });
        }
        [HttpPut("{id:int}/read")]
        public async Task<IActionResult> MarkRead(int id)
        {
            var row = await _db.Notices.FirstOrDefaultAsync(notice =>
                notice.noticeId == id && notice.userId == CurrentUserId());
            if (row == null)
                return NotFound(new { message = "That notice does not exist." });
            row.isRead = true;
            await _db.SaveChangesAsync();
            return Ok(ToItem(row));
        }
        private static NoticeItem ToItem(Notices row)
        {
            return new NoticeItem
            {
                noticeId = row.noticeId,
                claimId = row.claimId,
                message = row.message,
                isRead = row.isRead,
                createdAt = row.createdAt
            };
        }
        private int CurrentUserId()
        {
            return int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        }
    }
}
