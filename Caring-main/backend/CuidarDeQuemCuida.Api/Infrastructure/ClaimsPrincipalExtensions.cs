using System.Security.Claims;

namespace CuidarDeQuemCuida.Api.Infrastructure;

public static class ClaimsPrincipalExtensions
{
    /// <summary>Id do utilizador autenticado. Só usar em endpoints com <c>RequireAuthorization()</c>.</summary>
    public static int GetUserId(this ClaimsPrincipal principal) =>
        int.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? throw new InvalidOperationException("Pedido sem utilizador autenticado."));
}
