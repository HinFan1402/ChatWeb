using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Identity;
using ChatWeb.Model;
using ChatWeb.Data;
using System.Collections.Concurrent;
using ChatWeb.DTOs;
using Microsoft.EntityFrameworkCore;
using ChatWeb.Extensions;

namespace ChatWeb.Hubs;

[Authorize]
public class ChatHub : Hub
{
    private readonly UserManager<AppUserModel> _userManager;
    private readonly AppDbContext _dbContext;

    public ChatHub(UserManager<AppUserModel> userManager, AppDbContext dbContext)
    {
        _userManager = userManager;
        _dbContext = dbContext;
    }

    public static readonly ConcurrentDictionary<string, OnlineUserDto> OnlineUsers = new();

    public override async Task OnConnectedAsync()
    {
        var userName = Context.User?.Identity?.Name;
        if (string.IsNullOrEmpty(userName)) return;

        var currentUser = await _userManager.FindByNameAsync(userName);
        if (currentUser == null) return;

        var connectionId = Context.ConnectionId;

        if (OnlineUsers.ContainsKey(userName))
        {
            OnlineUsers[userName].ConnectionId = connectionId;
            OnlineUsers[userName].IsOnline = true;
        }
        else
        {
            var user = new OnlineUserDto
            {
                Id = currentUser.Id,
                ConnectionId = connectionId,
                UserName = currentUser.UserName,
                ProfileImage = currentUser.ProfileImage,
                FullName = currentUser.FullName,
                IsOnline = true
            };

            OnlineUsers.TryAdd(userName, user);
        }

        await LoadAllUnreadMessages(currentUser.Id);


        await Clients.All.SendAsync("OnlineUsers", await GetAllUser());
    }


    public async Task SendMessage(MessageRequestDto message)
    {
        var senderUserName = Context.User?.Identity?.Name;
        if (string.IsNullOrEmpty(senderUserName)) return;

        var sender = await _userManager.FindByNameAsync(senderUserName);
        var receiver = await _userManager.FindByIdAsync(message.ReceiverId);

        if (sender == null || receiver == null) return;


        var newMsg = new MessageModel
        {
            Sender = sender,
            Receiver = receiver,
            SenderId = sender.Id,
            ReceiverId = receiver.Id,
            IsRead = false,
            createOn = DateTime.UtcNow,
            Content = message.Content
        };

        _dbContext.messageModels.Add(newMsg);
        await _dbContext.SaveChangesAsync();


        await Clients.Users(new[] { sender.Id, receiver.Id })
            .SendAsync("ReceiveMessage", new MessageResponseDto
            {
                Id = newMsg.Id,
                Content = newMsg.Content,
                CreatedOn = newMsg.createOn,
                SenderId = newMsg.SenderId,
                ReceiverId = newMsg.ReceiverId,
                IsRead = newMsg.IsRead
            });


        await Clients.User(sender.Id).SendAsync("OnlineUsers", await GetAllUser(sender.Id));
        await Clients.User(receiver.Id).SendAsync("OnlineUsers", await GetAllUser(receiver.Id));
    }


    public async Task NotifyTyping(string recipientUserName)
    {
        var senderUserName = Context.User?.Identity?.Name;
        if (string.IsNullOrEmpty(senderUserName)) return;

        var connectionId = OnlineUsers.Values
            .FirstOrDefault(x => x.UserName == recipientUserName)?.ConnectionId;

        if (connectionId != null)
        {
            await Clients.Client(connectionId)
                .SendAsync("UserTyping", senderUserName);
        }
    }

    public async Task StopTyping(string recipientUserName)
    {
        var senderUserName = Context.User?.Identity?.Name;
        if (string.IsNullOrEmpty(senderUserName)) return;

        var connectionId = OnlineUsers.Values
            .FirstOrDefault(x => x.UserName == recipientUserName)?.ConnectionId;

        if (connectionId != null)
        {
            await Clients.Client(connectionId)
                .SendAsync("UserStopTyping", senderUserName);
        }
    }

    private async Task LoadAllUnreadMessages(string currentUserId)
    {
        var unreadMessages = await _dbContext.messageModels
            .Where(x => x.ReceiverId == currentUserId && !x.IsRead)
            .GroupBy(x => x.SenderId)
            .ToListAsync();

        foreach (var group in unreadMessages)
        {
            var messages = group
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
                .ToList();

            await Clients.User(currentUserId)
                .SendAsync("UnreadMessages", group.Key, messages);

            foreach (var msg in group)
            {
                msg.IsRead = true;
            }
        }

        await _dbContext.SaveChangesAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var username = Context.User?.Identity?.Name;
        if (!string.IsNullOrEmpty(username))
        {
            if (OnlineUsers.TryGetValue(username, out var user))
            {
                user.IsOnline = false;
            }
        }

        await Clients.All.SendAsync("OnlineUsers", await GetAllUser());
    }

    private async Task<IEnumerable<OnlineUserDto>> GetAllUser(string? viewerId = null)
    {
        var userId = viewerId ?? Context.User?.GetUserId().ToString();

        var onlineUsersSet = new HashSet<string>(OnlineUsers.Keys);

        var users = await _userManager.Users
            .Select(u => new OnlineUserDto
            {
                Id = u.Id,
                UserName = u.UserName,
                FullName = u.FullName,
                ProfileImage = u.ProfileImage,
                IsOnline = onlineUsersSet.Contains(u.UserName!),
                UnreadCount = _dbContext.messageModels.Count(x =>
                    x.ReceiverId == userId &&
                    x.SenderId == u.Id &&
                    !x.IsRead)
            })
            .OrderByDescending(u => u.IsOnline)
            .ToListAsync();

        return users;
    }
}
