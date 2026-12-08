using System.Data;
using CuidarDeQuemCuida.Api.Contracts;
using CuidarDeQuemCuida.Api.Data;
using CuidarDeQuemCuida.Api.Domain;
using CuidarDeQuemCuida.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CuidarDeQuemCuida.Api.Assistant;

public sealed record ChatReply(
    ChatMessage? UserMessage, ChatMessage? AssistantMessage, LlmError? Error, bool Crisis, bool ContextChanged = false);

public sealed class ChatService(AppDbContext db, LlmClient llm, LocalClock clock, IOptionsMonitor<LlmOptions> options)
{
    /// <summary>
    /// Envia a mensagem ao serviço de IA com o histórico recente e guarda a pergunta e a resposta.
    /// Se o serviço falhar, não guarda nada: a app mantém o texto para a pessoa tentar outra vez.
    /// </summary>
    public async Task<ChatReply> ReplyAsync(User user, string text, bool viaVoice, CancellationToken ct)
    {
        var crisis = CrisisDetector.IsCrisis(text);
        var contextStartId = await GetContextStartIdAsync(user.Id, ct);

        var history = await db.ChatMessages
            .Where(m => m.UserId == user.Id && m.Id > contextStartId && m.Role != ChatRole.ContextReset)
            .OrderByDescending(m => m.CreatedAtUtc)
            .ThenByDescending(m => m.Id)
            .Take(options.CurrentValue.HistoryMessages)
            .ToListAsync(ct);
        history.Reverse();

        var lastRecord = await db.EmotionalRecords
            .Where(r => r.UserId == user.Id)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ThenByDescending(r => r.Id)
            .FirstOrDefaultAsync(ct);

        var messages = new List<LlmMessage> { new("system", AssistantPrompt.Build(user, lastRecord, clock, crisis)) };
        messages.AddRange(history.Select(m => new LlmMessage(m.Role == ChatRole.User ? "user" : "assistant", m.Content)));
        messages.Add(new LlmMessage("user", text));

        var result = await llm.CompleteAsync(messages, ct);
        if (!result.Ok) return new ChatReply(null, null, result.Error, crisis);

        var (content, suggestionId) = SuggestionCatalog.Extract(result.Text!);
        if (crisis) suggestionId = null;
        if (content.Length == 0)
        {
            content = "Estou aqui contigo. Queres contar-me um pouco mais sobre como te sentes?";
        }

        // A resposta pode ter sido gerada enquanto o registo foi alterado noutro ecrã ou dispositivo.
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        if (contextStartId != await GetContextStartIdAsync(user.Id, ct))
        {
            return new ChatReply(null, null, null, crisis, ContextChanged: true);
        }

        var now = clock.UtcNow;
        var userMessage = new ChatMessage
        {
            UserId = user.Id,
            Role = ChatRole.User,
            Content = text,
            ViaVoice = viaVoice,
            CrisisDetected = crisis,
            CreatedAtUtc = now,
        };
        var assistantMessage = new ChatMessage
        {
            UserId = user.Id,
            Role = ChatRole.Assistant,
            Content = content.Length > 4000 ? content[..4000] : content,
            SuggestionId = suggestionId,
            CrisisDetected = crisis,
            CreatedAtUtc = now.AddMilliseconds(1),
        };

        db.ChatMessages.Add(userMessage);
        db.ChatMessages.Add(assistantMessage);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return new ChatReply(userMessage, assistantMessage, null, crisis);
    }

    private async Task<int> GetContextStartIdAsync(int userId, CancellationToken ct) =>
        await db.ChatMessages
            .Where(m => m.UserId == userId && m.Role == ChatRole.ContextReset)
            .MaxAsync(m => (int?)m.Id, ct) ?? 0;

    public static ChatMessageDto ToDto(ChatMessage m) => new(
        m.Id,
        m.Role == ChatRole.User ? "user" : "assistant",
        m.Content,
        SuggestionCatalog.Find(m.SuggestionId),
        m.CrisisDetected,
        m.ViaVoice,
        LocalClock.AsUtc(m.CreatedAtUtc));
}
