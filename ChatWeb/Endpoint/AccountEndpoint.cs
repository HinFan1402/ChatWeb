using ChatWeb.Common;
using ChatWeb.DTOs;
using ChatWeb.Extensions;
using ChatWeb.Model;
using ChatWeb.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ChatWeb.Endpoint;

public static class AccountEndpoint
{
    public static RouteGroupBuilder MapAccountEndpoint(this WebApplication app)
    {
        var group = app.MapGroup("/chatweb").WithTags("account");
        group.MapPost("/register", async (HttpContext context, UserManager<AppUserModel>
        UserManager, [FromForm] string email, [FromForm] string userName,
        [FromForm] string password, [FromForm] IFormFile profileImage) =>
        {
            var userFromDb = await UserManager.FindByEmailAsync(email);
            if (userFromDb is not null)
            {
                return Results.BadRequest(Response<string>.Failure("Email người dùng đã tồn tại!"));

            }
            if (profileImage is null)
            {
                return Results.BadRequest(Response<string>.Failure("Vui lòng cập nhật ảnh đại diện của bạn!"));
            }

            var picture = await FileUpload.Upload(profileImage);
            picture = $"{context.Request.Scheme}://{context.Request.Host}/upload/{picture}";
            var user = new AppUserModel
            {
                Email = email,
                UserName = userName,
                ProfileImage = picture
            };
            var result = await UserManager.CreateAsync(user, password);
            if (!result.Succeeded)
            {
                return Results.BadRequest(Response<string>.Failure(result.Errors.Select(x => x.Description).FirstOrDefault()!));
            }
            return Results.Ok(Response<string>.Success("", "Tạo người dùng thành công!"));
        }).DisableAntiforgery();
        group.MapPost("/login", async (UserManager<AppUserModel> userManager,
        TokenService tokenService, LoginDTO dto) =>
        {
            if (dto is null)
            {
                return Results.BadRequest(Response<string>.Failure("Thông tin đăng nhập không đúng"));
            }
            var user = await userManager.FindByEmailAsync(dto.Email);
            if (user is null)
            {
                return Results.BadRequest(Response<string>.Failure(" Không tìm thấy thông tin đăng nhập!"));
            }
            var result = await userManager.CheckPasswordAsync(user, dto.PassWord);
            if (!result)
            {
                return Results.BadRequest(Response<string>.Failure("Mật khẩu không đúng!"));

            }
            var token = tokenService.GenerateToken(user.Id, user.UserName!);
            return Results.Ok(Response<string>.Success(token, "Đăng nhập thành công!"));

        });
        group.MapGet("/me", async (HttpContext context, UserManager<AppUserModel> _userManager) =>
        {
            var currentLoggedInUserId = context.User.GetUserId();
            var currentLoggedInUser = await _userManager.Users.SingleOrDefaultAsync(x => x.Id == currentLoggedInUserId.ToString());
            return Results.Ok(Response<AppUserModel>.Success(currentLoggedInUser!, "Lấy thông tin người dùng thành công!"));

        }).RequireAuthorization();
        return group;
    }
}
