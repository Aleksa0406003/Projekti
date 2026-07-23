using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using MqttApp.Data;
using MqttApp.DTOs;

namespace MqttApp.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public AuthController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    /// <summary>
    /// Korisnik unosi username i password svog uredjaja.
    /// Vraća JWT token koji se koristi za dohvat mjerenja.
    /// </summary>
    [HttpPost("login")]
    public IActionResult Login([FromBody] LoginRequest request)
    {
        var device = _db.DeviceCredentials
            .FirstOrDefault(d => d.Username == request.Username);

        if (device == null || !BCrypt.Net.BCrypt.Verify(request.Password, device.PasswordHash))
            return Unauthorized(new { message = "Pogrešan username ili password." });

        var token = GenerateJwt(device.Username, device.DeviceLabel);
        return Ok(new LoginResponse(token, device.DeviceLabel));
    }

    private string GenerateJwt(string username, string deviceLabel)
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));

        var claims = new[]
        {
            new Claim("device_username", username),
            new Claim("device_label", deviceLabel),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddDays(30),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
