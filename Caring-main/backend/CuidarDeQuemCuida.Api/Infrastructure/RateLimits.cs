using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace CuidarDeQuemCuida.Api.Infrastructure;

public static class RateLimits
{
    /// <summary>Login, registo e renovação de sessão: 10 pedidos por minuto por endereço IP.</summary>
    public const string Auth = "auth";

    /// <summary>Mensagens e áudio para o assistente: 20 pedidos por minuto por utilizador (protege a quota gratuita).</summary>
    public const string Chat = "chat";

    public static void Configure(RateLimiterOptions options)
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.OnRejected = (context, _) => new ValueTask(
            Results.Problem(
                    title: "Fizeste muitos pedidos seguidos. Espera um minuto e tenta outra vez.",
                    statusCode: StatusCodes.Status429TooManyRequests)
                .ExecuteAsync(context.HttpContext));

        options.AddPolicy(Auth, context => RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));

        options.AddPolicy(Chat, context => RateLimitPartition.GetFixedWindowLimiter(
            context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonimo",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
    }
}
