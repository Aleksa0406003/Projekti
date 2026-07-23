using MQTTnet;
using MQTTnet.Client;
using MqttApp.Data;
using MqttApp.Models;

namespace MqttApp.Services;

public class MqttListenerService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _config;
    private readonly ILogger<MqttListenerService> _logger;

    public MqttListenerService(
        IServiceScopeFactory scopeFactory,
        IConfiguration config,
        ILogger<MqttListenerService> logger)
    {
        _scopeFactory = scopeFactory;
        _config = config;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var factory = new MqttFactory();
        var client = factory.CreateMqttClient();

        // Topic format koji uredjaji koriste: devices/{username}/data
        // Svaki uredjaj šalje samo na svom username topicu
        client.ApplicationMessageReceivedAsync += async e =>
        {
            try
            {
                var topic = e.ApplicationMessage.Topic;
                var payload = e.ApplicationMessage.ConvertPayloadToString();

                // Izvuci username iz topica: devices/user_a/data → "user_a"
                var parts = topic.Split('/');
                if (parts.Length < 3) return;
                var deviceUsername = parts[1];

                // Pokušaj parsirati vrijednost i opcionalno unit
                // Uredjaj može slati "23.5" ili "23.5:°C"
                double value;
                string unit = "";
                if (payload.Contains(':'))
                {
                    var split = payload.Split(':', 2);
                    value = double.Parse(split[0], System.Globalization.CultureInfo.InvariantCulture);
                    if (split[1].Trim() == "C")
                        unit = "°C";
                    else
                        unit = split[1].Trim();
                }
                else
                {
                    value = double.Parse(payload, System.Globalization.CultureInfo.InvariantCulture);
                }

                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                // Spremi samo ako postoji registrovani uredjaj s tim usernameom
                var deviceExists = db.DeviceCredentials.Any(d => d.Username == deviceUsername);
                if (!deviceExists)
                {
                    _logger.LogWarning("Primljeno mjerenje od nepoznatog uredjaja: {Username}", deviceUsername);
                    return;
                }

                db.Measurements.Add(new Measurement
                {
                    DeviceUsername = deviceUsername,
                    Value = value,
                    Unit = unit,
                    Topic = topic,
                    Timestamp = DateTime.UtcNow
                });

                await db.SaveChangesAsync(stoppingToken);
                _logger.LogInformation("Mjerenje spaseno: {Username} → {Value} {Unit}", deviceUsername, value, unit);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Greška pri obradi MQTT poruke");
            }
        };

        var options = new MqttClientOptionsBuilder()
            .WithTcpServer("localhost", 1883)
            .WithCredentials(
                _config["Mosquitto:Username"],
                _config["Mosquitto:Password"]
            )
            .WithCleanSession()
            .Build();

        // Automatski pokušaj reconect ako se konekcija izgubi
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!client.IsConnected)
                {
                    await client.ConnectAsync(options, stoppingToken);
                    await client.SubscribeAsync("devices/#", cancellationToken: stoppingToken);
                    _logger.LogInformation("Spojen na Mosquitto, slušam devices/#");
                }
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "MQTT konekcija izgubljena, pokušavam ponovo za 10s...");
                await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
            }
        }

        if (client.IsConnected)
            await client.DisconnectAsync();
    }
}
