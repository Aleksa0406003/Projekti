namespace MqttApp.Models;

public class DeviceCredential
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string DeviceLabel { get; set; } = string.Empty; // npr. "Soba 1", "Garaža"
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<Measurement> Measurements { get; set; } = new List<Measurement>();
}
