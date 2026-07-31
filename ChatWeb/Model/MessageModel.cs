namespace ChatWeb.Model;

public class MessageModel
{
    public int Id { get; set; }
    public string? SenderId { get; set; }
    public string ReceiverId { get; set; } = string.Empty;
    public string? Content { get; set; }
    public DateTime createOn { get; set; }
    public bool IsRead { get; set; }
    public AppUserModel? Sender { get; set; }
    public AppUserModel? Receiver { get; set; }
}
