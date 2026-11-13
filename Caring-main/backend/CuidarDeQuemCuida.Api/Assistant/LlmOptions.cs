namespace CuidarDeQuemCuida.Api.Assistant;

/// <summary>
/// Configuração do serviço de IA. Funciona com qualquer serviço compatível com a API da OpenAI
/// (Groq por defeito). A chave NÃO vai para o appsettings.json: usar user-secrets ou a variável
/// de ambiente Llm__ApiKey (ver README).
/// </summary>
public sealed class LlmOptions
{
    public const string Section = "Llm";

    public string ProviderName { get; set; } = "Groq";

    public string BaseUrl { get; set; } = "https://api.groq.com/openai/v1/";

    public string ApiKey { get; set; } = "";

    public string ChatModel { get; set; } = "openai/gpt-oss-120b";

    public string TranscriptionModel { get; set; } = "whisper-large-v3-turbo";

    /// <summary>Só para modelos com raciocínio (ex.: gpt-oss). Deixar vazio nos outros.</summary>
    public string ReasoningEffort { get; set; } = "low";

    public double Temperature { get; set; } = 0.6;

    public int MaxTokens { get; set; } = 800;

    public int TimeoutSeconds { get; set; } = 30;

    /// <summary>Quantas mensagens anteriores da conversa são enviadas como contexto.</summary>
    public int HistoryMessages { get; set; } = 20;
}
