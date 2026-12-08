using System.Data;
using System.Security.Claims;
using CuidarDeQuemCuida.Api.Assistant;
using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace CuidarDeQuemCuida.Api.Endpoints;

/// <summary>RF4, RF5 e RF7: conversa com o assistente, sugestões e voz.</summary>
public static class ChatEndpoints
{
    private const int MaxMessageLength = 2000;
    private const long MaxAudioBytes = 10 * 1024 * 1024;

    public static void MapChatEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/chat").WithTags("Assistente").RequireAuthorization();

        group.MapGet("/messages", GetMessages);
        group.MapDelete("/messages", DeleteMessages);
        group.MapPost("/consent", AcceptConsent);
        group.MapPost("/messages", SendMessage).RequireRateLimiting(RateLimits.Chat);
        group.MapPost("/transcribe", Transcribe).RequireRateLimiting(RateLimits.Chat).DisableAntiforgery();
    }

    private static async Task<IResult> GetMessages(ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        var messages = await db.ChatMessages
            .Where(m => m.UserId == userId && m.Role != ChatRole.ContextReset)
            .OrderByDescending(m => m.CreatedAtUtc)
            .ThenByDescending(m => m.Id)
            .Take(100)
            .ToListAsync(ct);
        messages.Reverse();

        return TypedResults.Ok(messages.Select(ChatService.ToDto).ToList());
    }

    private static async Task<IResult> DeleteMessages(
        ClaimsPrincipal principal, AppDbContext db, LocalClock clock, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        await db.ChatMessages.Where(m => m.UserId == userId).ExecuteDeleteAsync(ct);
        db.ChatMessages.Add(ChatMessage.CreateContextReset(userId, clock.UtcNow));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> AcceptConsent(
        ClaimsPrincipal principal, AppDbContext db, LocalClock clock, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return TypedResults.Unauthorized();

        user.ChatConsentAtUtc ??= clock.UtcNow;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> SendMessage(
        SendMessageRequest request, ClaimsPrincipal principal, AppDbContext db, ChatService chat, CancellationToken ct)
    {
        var text = (request.Text ?? "").Trim();
        if (text.Length == 0)
        {
            return Invalid("text", "Escreve uma mensagem.", "A mensagem está vazia.");
        }

        if (text.Length > MaxMessageLength)
        {
            return Invalid("text", $"A mensagem pode ter no máximo {MaxMessageLength} caracteres.", "A mensagem é demasiado longa.");
        }

        var userId = principal.GetUserId();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return TypedResults.Unauthorized();
        if (user.ChatConsentAtUtc is null) return ConsentRequired();

        var reply = await chat.ReplyAsync(user, text, request.ViaVoice, ct);
        if (reply.ContextChanged)
        {
            return TypedResults.Problem(
                title: "A conversa mudou entretanto. Tenta enviar a mensagem outra vez.",
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?> { ["code"] = "chat_context_changed", ["crisis"] = reply.Crisis });
        }
        if (reply.Error is { } error) return AssistantError(error, reply.Crisis, isTranscription: false);

        return TypedResults.Ok(new SendMessageResponse(
            ChatService.ToDto(reply.UserMessage!), ChatService.ToDto(reply.AssistantMessage!)));
    }

    private static async Task<IResult> Transcribe(
        IFormFile? audio, ClaimsPrincipal principal, AppDbContext db, LlmClient llm, CancellationToken ct)
    {
        if (audio is null || audio.Length == 0)
        {
            return Invalid("audio", "Não chegou nenhum áudio.", "Não chegou nenhum áudio.");
        }

        if (audio.Length > MaxAudioBytes)
        {
            return Invalid("audio", "Grava uma mensagem mais curta.", "O áudio é demasiado longo.");
        }

        var userId = principal.GetUserId();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return TypedResults.Unauthorized();
        if (user.ChatConsentAtUtc is null) return ConsentRequired();

        // O áudio vai direto para o serviço de transcrição; não é guardado no servidor.
        await using var stream = audio.OpenReadStream();
        var fileName = string.IsNullOrWhiteSpace(audio.FileName) ? "mensagem.m4a" : Path.GetFileName(audio.FileName);
        var result = await llm.TranscribeAsync(stream, fileName, audio.ContentType, ct);

        if (!result.Ok) return AssistantError(result.Error!.Value, crisis: false, isTranscription: true);

        return TypedResults.Ok(new TranscriptionResponse(result.Text!));
    }

    private static IResult Invalid(string field, string message, string title) =>
        TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] }, title: title);

    private static IResult ConsentRequired() => TypedResults.Problem(
        title: "Antes de usar o assistente, lê e aceita o aviso sobre os teus dados.",
        statusCode: StatusCodes.Status403Forbidden,
        extensions: new Dictionary<string, object?> { ["code"] = "consent_required" });

    private static IResult AssistantError(LlmError error, bool crisis, bool isTranscription)
    {
        var (status, code, title) = error switch
        {
            LlmError.NotConfigured => (StatusCodes.Status503ServiceUnavailable, "assistant_not_configured",
                "O assistente ainda não está configurado no servidor."),
            LlmError.InvalidKey => (StatusCodes.Status503ServiceUnavailable, "assistant_invalid_key",
                "O assistente está indisponível por um problema de configuração do servidor."),
            LlmError.RateLimited => (StatusCodes.Status429TooManyRequests, "assistant_busy",
                "O assistente recebeu muitos pedidos. Tenta outra vez daqui a um minuto."),
            _ => (StatusCodes.Status503ServiceUnavailable, "assistant_unavailable",
                isTranscription
                    ? "Não consegui transformar o áudio em texto. Tenta outra vez ou escreve a mensagem."
                    : "O assistente não conseguiu responder agora. Tenta outra vez."),
        };

        return TypedResults.Problem(
            title: title,
            statusCode: status,
            extensions: new Dictionary<string, object?> { ["code"] = code, ["crisis"] = crisis });
    }
}
