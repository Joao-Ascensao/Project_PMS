using System.Security.Claims;
using System.Text.RegularExpressions;
using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Infrastructure;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CuidarDeQuemCuida.Api.Endpoints;

/// <summary>
/// RF1 e RF2: criar conta, iniciar sessão e renovar a sessão.
/// Terminar sessão é feito na app (apaga os tokens guardados no telemóvel).
/// As respostas de login trazem { tokenType, accessToken, expiresIn, refreshToken }.
/// </summary>
public static partial class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Autenticação");

        group.MapPost("/register", Register).RequireRateLimiting(RateLimits.Auth);
        group.MapPost("/login", Login).RequireRateLimiting(RateLimits.Auth);
        group.MapPost("/refresh", Refresh).RequireRateLimiting(RateLimits.Auth);
        group.MapGet("/me", Me).RequireAuthorization();
    }

    private static async Task<IResult> Register(
        RegisterRequest request, AppDbContext db, IPasswordHasher<User> hasher, LocalClock clock, CancellationToken ct)
    {
        var name = (request.Name ?? "").Trim();
        var email = NormalizeEmail(request.Email);
        var password = request.Password ?? "";
        var errors = new Dictionary<string, string[]>();

        if (name.Length < 2) errors["name"] = ["Escreve o teu nome."];
        else if (name.Length > 60) errors["name"] = ["O nome pode ter no máximo 60 caracteres."];

        if (email.Length is 0 or > 254 || !EmailFormat().IsMatch(email)) errors["email"] = ["Escreve um email válido."];

        if (password.Length < 8) errors["password"] = ["A palavra-passe precisa de ter pelo menos 8 caracteres."];
        else if (password.Length > 128) errors["password"] = ["A palavra-passe pode ter no máximo 128 caracteres."];

        if (request.ConfirmPassword != password) errors["confirmPassword"] = ["As palavras-passe não coincidem."];

        if (!errors.ContainsKey("email") && await db.Users.AnyAsync(u => u.Email == email, ct))
        {
            errors["email"] = ["Já existe uma conta com este email."];
        }

        if (errors.Count > 0) return TypedResults.ValidationProblem(errors, title: "Verifica os dados do formulário.");

        var user = new User { Name = name, Email = email, PasswordHash = "", CreatedAtUtc = clock.UtcNow };
        user.PasswordHash = hasher.HashPassword(user, password);
        db.Users.Add(user);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Duas contas criadas ao mesmo tempo com o mesmo email: o índice único trava a segunda.
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]> { ["email"] = ["Já existe uma conta com este email."] },
                title: "Verifica os dados do formulário.");
        }

        return SignIn(user);
    }

    private static async Task<IResult> Login(
        LoginRequest request, AppDbContext db, IPasswordHasher<User> hasher, CancellationToken ct)
    {
        var email = NormalizeEmail(request.Email);
        var password = request.Password ?? "";
        var user = email.Length == 0 ? null : await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);

        if (user is null)
        {
            // Mesmo trabalho de verificação quando o email não existe, para não revelar quais emails têm conta.
            hasher.VerifyHashedPassword(DummyUser, DummyHash.Value, password);
            return InvalidCredentials();
        }

        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed) return InvalidCredentials();

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = hasher.HashPassword(user, password);
            await db.SaveChangesAsync(ct);
        }

        return SignIn(user);
    }

    private static async Task<IResult> Refresh(
        RefreshRequest request, IOptionsMonitor<BearerTokenOptions> bearerOptions, AppDbContext db, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken)) return TypedResults.Unauthorized();

        var protector = bearerOptions.Get(BearerTokenDefaults.AuthenticationScheme).RefreshTokenProtector;
        var ticket = protector.Unprotect(request.RefreshToken);

        if (ticket?.Properties.ExpiresUtc is not { } expiresUtc || DateTimeOffset.UtcNow >= expiresUtc)
        {
            return TypedResults.Unauthorized();
        }

        if (!int.TryParse(ticket.Principal.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        return user is null ? TypedResults.Unauthorized() : SignIn(user);
    }

    private static async Task<IResult> Me(ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return TypedResults.Unauthorized();

        return TypedResults.Ok(new MeResponse(user.Id, user.Name, user.Email, user.ChatConsentAtUtc is not null));
    }

    private static IResult SignIn(User user)
    {
        var identity = new ClaimsIdentity(
            [
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Name),
                new Claim(ClaimTypes.Email, user.Email),
            ],
            BearerTokenDefaults.AuthenticationScheme);

        return TypedResults.SignIn(new ClaimsPrincipal(identity), authenticationScheme: BearerTokenDefaults.AuthenticationScheme);
    }

    private static IResult InvalidCredentials() =>
        TypedResults.Problem(title: "Email ou palavra-passe incorretos.", statusCode: StatusCodes.Status401Unauthorized);

    private static string NormalizeEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();

    private static readonly User DummyUser = new() { Name = "-", Email = "-", PasswordHash = "" };

    private static readonly Lazy<string> DummyHash =
        new(() => new PasswordHasher<User>().HashPassword(DummyUser, Guid.NewGuid().ToString()));

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailFormat();
}
