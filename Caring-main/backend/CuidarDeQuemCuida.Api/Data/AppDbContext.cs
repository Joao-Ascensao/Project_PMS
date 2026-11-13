using CuidarDeQuemCuida.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace CuidarDeQuemCuida.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<EmotionalRecord> EmotionalRecords => Set<EmotionalRecord>();
    public DbSet<ChatMessage> ChatMessages => Set<ChatMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();
        modelBuilder.Entity<User>().Property(u => u.Name).HasMaxLength(60);
        modelBuilder.Entity<User>().Property(u => u.Email).HasMaxLength(254);

        modelBuilder.Entity<EmotionalRecord>().HasIndex(r => new { r.UserId, r.CreatedAtUtc });

        modelBuilder.Entity<ChatMessage>().HasIndex(m => new { m.UserId, m.CreatedAtUtc });
        modelBuilder.Entity<ChatMessage>().Property(m => m.Role).HasConversion<string>().HasMaxLength(16);
        modelBuilder.Entity<ChatMessage>().Property(m => m.Content).HasMaxLength(4000);
        modelBuilder.Entity<ChatMessage>().Property(m => m.SuggestionId).HasMaxLength(32);
    }
}
