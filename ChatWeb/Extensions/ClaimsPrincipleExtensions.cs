using System.Security.Claims;

namespace ChatWeb.Extensions;

public static class ClaimsPrincipleExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal user)
    {
        var id = user.FindFirstValue(ClaimTypes.NameIdentifier);

        if (id == null)
            throw new Exception("Không tìm thấy ID người dùng!");

        return Guid.Parse(id);
    }
}
