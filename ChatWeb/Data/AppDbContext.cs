using ChatWeb.Model;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace ChatWeb.Data;

public class AppDbContext : IdentityDbContext<AppUserModel>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<MessageModel> messageModels { get; set; }
}
