namespace ChatWeb.DTOs;

public class MessageRequestDto
{
    public string ReceiverId { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
}
