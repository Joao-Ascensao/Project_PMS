namespace CuidarDeQuemCuida.Api.Contracts;

// Autenticação
public record RegisterRequest(string? Name, string? Email, string? Password, string? ConfirmPassword);

public record LoginRequest(string? Email, string? Password);

public record RefreshRequest(string? RefreshToken);

public record MeResponse(int Id, string Name, string Email, bool ChatConsent);

// Registo emocional
public record SaveRecordRequest(int Mood, int Stress);

public record RecordDto(int Id, int Mood, int Stress, DateTime CreatedAt);

public record TodayRecordResponse(DateOnly Date, RecordDto? Record);

// Evolução (dashboard)
public record DashboardDay(DateOnly Date, double? Mood, double? Stress, int Count);

public record HardestDay(DateOnly Date, double Mood, double Stress);

public record DashboardResponse(
    string Period,
    DateOnly From,
    DateOnly To,
    IReadOnlyList<DashboardDay> Days,
    double? MoodAverage,
    double? StressAverage,
    int RecordCount,
    HardestDay? HardestDay);

// Assistente
public record SendMessageRequest(string? Text, bool ViaVoice);

public record SuggestionDto(string Id, string Title, string Description);

public record ChatMessageDto(
    int Id,
    string Role,
    string Content,
    SuggestionDto? Suggestion,
    bool Crisis,
    bool ViaVoice,
    DateTime CreatedAt);

public record SendMessageResponse(ChatMessageDto UserMessage, ChatMessageDto AssistantMessage);

public record TranscriptionResponse(string Text);

public record HealthResponse(string Status, bool AssistantConfigured, string AssistantProvider);
