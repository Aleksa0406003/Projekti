namespace MqttApp.Models;

public class Measurement
{
    public int Id { get; set; }
    public string DeviceUsername { get; set; } = string.Empty;
    public double Value { get; set; }
    public string Unit { get; set; } = string.Empty; // "°C", "%", itd.
    public string Topic { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    public DeviceCredential? Device { get; set; }
}
