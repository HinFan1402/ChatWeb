using System.ComponentModel.DataAnnotations;

namespace ChatWeb.DTOs;

public class LoginDTO
{
    [Required]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string PassWord { get; set; } = string.Empty;
}
