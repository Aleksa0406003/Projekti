namespace MqttApp.DTOs;

public record LoginRequest(string Username, string Password);

public record LoginResponse(string Token, string DeviceLabel);

public record MeasurementDto(
    int Id,
    double Value,
    string Unit,
    string Topic,
    DateTime Timestamp
);
