using Microsoft.AspNetCore.Identity;

namespace ChatWeb.Model;

public class AppUserModel : IdentityUser
{
    public string? FullName { get; set; }
    public string? ProfileImage { get; set; }
}
