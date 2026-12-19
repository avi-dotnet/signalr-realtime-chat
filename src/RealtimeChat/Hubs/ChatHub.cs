using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace RealtimeChat.Hubs;

/// <summary>
/// Real-time chat hub: room-scoped messaging, presence tracking and typing
/// indicators. Presence is kept in a thread-safe dictionary keyed by
/// connection id so concurrent hub invocations stay consistent.
/// </summary>
public class ChatHub : Hub
{
    private sealed record PresenceEntry(string UserName, string Room);

    private static readonly ConcurrentDictionary<string, PresenceEntry> Presence = new();

    /// <summary>Join a chat room and announce the new presence to its members.</summary>
    public async Task JoinRoom(string userName, string room)
    {
        userName = Sanitise(userName, "Anonymous");
        room = Sanitise(room, "general");

        // Leave any previous room first so presence stays accurate.
        if (Presence.TryGetValue(Context.ConnectionId, out var previous) && previous.Room != room)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, previous.Room);
            await Clients.Group(previous.Room).SendAsync("UserLeft", previous.UserName);
            await BroadcastPresenceAsync(previous.Room);
        }

        Presence[Context.ConnectionId] = new PresenceEntry(userName, room);
        await Groups.AddToGroupAsync(Context.ConnectionId, room);

        await Clients.Group(room).SendAsync("UserJoined", userName);
        await BroadcastPresenceAsync(room);
    }

    /// <summary>Broadcast a message to everyone in the room.</summary>
    public async Task SendMessage(string room, string message)
    {
        if (!Presence.TryGetValue(Context.ConnectionId, out var sender))
            return;

        message = message?.Trim() ?? string.Empty;
        if (message.Length == 0)
            return;
        if (message.Length > 1000)
            message = message[..1000];

        await Clients.Group(sender.Room).SendAsync(
            "ReceiveMessage",
            sender.UserName,
            message,
            DateTime.UtcNow.ToString("HH:mm"));
    }

    /// <summary>Notify the room that the current user is typing.</summary>
    public async Task SendTyping(string room)
    {
        if (!Presence.TryGetValue(Context.ConnectionId, out var sender))
            return;

        await Clients.OthersInGroup(sender.Room).SendAsync("UserTyping", sender.UserName);
    }

    /// <summary>Clean up presence when a connection drops.</summary>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (Presence.TryRemove(Context.ConnectionId, out var entry))
        {
            await Clients.Group(entry.Room).SendAsync("UserLeft", entry.UserName);
            await BroadcastPresenceAsync(entry.Room);
        }

        await base.OnDisconnectedAsync(exception);
    }

    private Task BroadcastPresenceAsync(string room)
    {
        var users = Presence.Values
            .Where(p => p.Room == room)
            .Select(p => p.UserName)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(n => n)
            .ToArray();

        return Clients.Group(room).SendAsync("PresenceUpdated", users);
    }

    private static string Sanitise(string? value, string fallback)
    {
        var cleaned = (value ?? string.Empty).Trim();
        if (cleaned.Length == 0)
            return fallback;
        return cleaned.Length > 40 ? cleaned[..40] : cleaned;
    }
}
