using ChatWeb.Common;
using ChatWeb.Data;
using ChatWeb.DTOs;
using ChatWeb.Extensions;
using Microsoft.EntityFrameworkCore;

namespace ChatWeb.Endpoint;

public static class MessageEndpoint
{
    public static RouteGroupBuilder MapMessageEndpoint(this WebApplication app)
    {
        var group = app.MapGroup("/chatweb/message").WithTags("message").RequireAuthorization();

        group.MapGet("/history/{recipientId}",
            async (HttpContext context,
                   string recipientId,
                   AppDbContext dbContext) =>
        {
            var currentUserId = context.User.GetUserId().ToString();

            var messages = await dbContext.messageModels
                .Where(x =>
                    (x.ReceiverId == currentUserId && x.SenderId == recipientId) ||
                    (x.SenderId == currentUserId && x.ReceiverId == recipientId)
                )
                .OrderBy(x => x.createOn)
                .Select(x => new MessageResponseDto
                {
                    Id = x.Id,
                    Content = x.Content,
                    CreatedOn = x.createOn,
                    ReceiverId = x.ReceiverId,
                    SenderId = x.SenderId,
                    IsRead = x.IsRead
                })
                .ToListAsync();

            var unreadMessages = await dbContext.messageModels
                .Where(x =>
                    x.ReceiverId == currentUserId &&
                    x.SenderId == recipientId &&
                    !x.IsRead)
                .ToListAsync();

            if (unreadMessages.Any())
            {
                foreach (var msg in unreadMessages)
                {
                    msg.IsRead = true;
                }
                await dbContext.SaveChangesAsync();
            }

            return Results.Ok(Response<List<MessageResponseDto>>.Success(messages, "Lấy lịch sử chat thành công!"));
        });

        return group;
    }
}
