// SeedDevices.cs
// Pokreni ovaj script jednom da dodaš uredjaje u bazu.
// Koristi: dotnet script SeedDevices.cs  ILI  uključi u Program.cs privremeno.
//
// Primjer kako dodati uredjaj direktno kroz kod (stavi u Program.cs ispod db.Database.Migrate()):
//
//   var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
//   if (!db.DeviceCredentials.Any())
//   {
//       db.DeviceCredentials.AddRange(
//           new DeviceCredential {
//               Username = "uredjaj_001",
//               PasswordHash = BCrypt.Net.BCrypt.HashPassword("tajni_password_001"),
//               DeviceLabel = "Dnevna soba"
//           },
//           new DeviceCredential {
//               Username = "uredjaj_002",
//               PasswordHash = BCrypt.Net.BCrypt.HashPassword("tajni_password_002"),
//               DeviceLabel = "Garaža"
//           }
//       );
//       db.SaveChanges();
//   }
//
// VAŽNO: Username mora biti isti kao username koji uredjaj koristi na MQTT brokeru.
// Topic format koji uredjaj šalje: devices/{username}/data
// Payload format: "23.5" ili "23.5:°C"
