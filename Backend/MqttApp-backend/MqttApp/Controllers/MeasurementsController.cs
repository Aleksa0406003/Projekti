using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MqttApp.Data;
using MqttApp.DTOs;

namespace MqttApp.Controllers;

[ApiController]
[Route("api/measurements")]
[Authorize]
public class MeasurementsController : ControllerBase
{
    private readonly AppDbContext _db;

    public MeasurementsController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Vraća historiju mjerenja za uredjaj korisnika koji je prijavljen.
    /// Opcionalni query parametri: from, to, limit.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetMeasurements(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 100)
    {
        // Dohvati username iz JWT claimova
        var deviceUsername = User.FindFirst("device_username")?.Value;
        if (string.IsNullOrEmpty(deviceUsername))
            return Unauthorized();

        var query = _db.Measurements
            .Where(m => m.DeviceUsername == deviceUsername);

        if (from.HasValue)
            query = query.Where(m => m.Timestamp >= from.Value);

        if (to.HasValue)
            query = query.Where(m => m.Timestamp <= to.Value);

        var measurements = await query
            .OrderByDescending(m => m.Timestamp)
            .Take(Math.Min(limit, 1000)) // max 1000 odjednom
            .Select(m => new MeasurementDto(m.Id, m.Value, m.Unit, m.Topic, m.Timestamp))
            .ToListAsync();

        return Ok(measurements);
    }

    /// <summary>
    /// Vraća zadnje N mjerenja (default 10) — korisno za "trenutna vrijednost" na frontendu.
    /// </summary>
    [HttpGet("latest")]
    public async Task<IActionResult> GetLatest([FromQuery] int count = 10)
    {
        var deviceUsername = User.FindFirst("device_username")?.Value;
        if (string.IsNullOrEmpty(deviceUsername))
            return Unauthorized();

        var latest = await _db.Measurements
            .Where(m => m.DeviceUsername == deviceUsername)
            .OrderByDescending(m => m.Timestamp)
            .Take(count)
            .Select(m => new MeasurementDto(m.Id, m.Value, m.Unit, m.Topic, m.Timestamp))
            .ToListAsync();

        return Ok(latest);
    }
}
