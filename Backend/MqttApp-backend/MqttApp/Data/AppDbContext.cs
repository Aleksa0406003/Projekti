using Microsoft.EntityFrameworkCore;
using MqttApp.Models;

namespace MqttApp.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Measurement> Measurements => Set<Measurement>();
    public DbSet<DeviceCredential> DeviceCredentials => Set<DeviceCredential>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DeviceCredential>(e =>
        {
            e.HasIndex(d => d.Username).IsUnique();
        });

        modelBuilder.Entity<Measurement>(e =>
        {
            e.HasIndex(m => new { m.DeviceUsername, m.Timestamp });
            e.HasOne(m => m.Device)
             .WithMany(d => d.Measurements)
             .HasForeignKey(m => m.DeviceUsername)
             .HasPrincipalKey(d => d.Username)
             .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
