using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace CuidarDeQuemCuida.Api.Assistant;

public sealed record LlmMessage(string Role, string Content);

public enum LlmError
{
    NotConfigured,
    InvalidKey,
    RateLimited,
    Unavailable,
}

public sealed record LlmResult(string? Text, LlmError? Error)
{
    public bool Ok => Error is null;

    public static LlmResult Success(string text) => new(text, null);

    public static LlmResult Fail(LlmError error) => new(null, error);
}

/// <summary>
/// Cliente HTTP para um serviço compatível com a API da OpenAI:
/// <c>POST chat/completions</c> para o chatbot e <c>POST audio/transcriptions</c> para a voz.
/// </summary>
public sealed class LlmClient(HttpClient http, IOptionsMonitor<LlmOptions> options, ILogger<LlmClient> logger)
{
    public bool IsConfigured => !string.IsNullOrWhiteSpace(options.CurrentValue.ApiKey);

    public string ProviderName => options.CurrentValue.ProviderName;

    public async Task<LlmResult> CompleteAsync(IReadOnlyList<LlmMessage> messages, CancellationToken ct)
    {
        var o = options.CurrentValue;
        if (!IsConfigured) return LlmResult.Fail(LlmError.NotConfigured);

        var body = new Dictionary<string, object?>
        {
            ["model"] = o.ChatModel,
            ["messages"] = messages.Select(m => new { role = m.Role, content = m.Content }).ToList(),
            ["temperature"] = o.Temperature,
            ["max_completion_tokens"] = o.MaxTokens,
        };
        if (!string.IsNullOrWhiteSpace(o.ReasoningEffort)) body["reasoning_effort"] = o.ReasoningEffort;

        using var request = new HttpRequestMessage(HttpMethod.Post, Url(o, "chat/completions"))
        {
            // Corpo com tamanho conhecido (sem "chunked"), que todos os serviços aceitam.
            Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"),
        };

        return await SendAsync(request, o, root =>
            root.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString(), ct);
    }

    public async Task<LlmResult> TranscribeAsync(Stream audio, string fileName, string? contentType, CancellationToken ct)
    {
        var o = options.CurrentValue;
        if (!IsConfigured) return LlmResult.Fail(LlmError.NotConfigured);

        using var form = new MultipartFormDataContent();
        var file = new StreamContent(audio);
        file.Headers.ContentType = MediaTypeHeaderValue.TryParse(contentType, out var parsed)
            ? parsed
            : new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        form.Add(new StringContent(o.TranscriptionModel), "model");
        form.Add(new StringContent("pt"), "language");
        form.Add(new StringContent("json"), "response_format");

        using var request = new HttpRequestMessage(HttpMethod.Post, Url(o, "audio/transcriptions")) { Content = form };

        return await SendAsync(request, o, root => root.GetProperty("text").GetString(), ct);
    }

    private async Task<LlmResult> SendAsync(
        HttpRequestMessage request, LlmOptions o, Func<JsonElement, string?> read, CancellationToken ct)
    {
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", o.ApiKey);

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(o.TimeoutSeconds));

        try
        {
            using var response = await http.SendAsync(request, timeout.Token);

            if (!response.IsSuccessStatusCode)
            {
                var details = await response.Content.ReadAsStringAsync(timeout.Token);
                logger.LogWarning("O serviço de IA ({Provider}) respondeu {Status}: {Details}",
                    o.ProviderName, (int)response.StatusCode, details.Length > 500 ? details[..500] : details);

                return LlmResult.Fail(response.StatusCode switch
                {
                    HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden => LlmError.InvalidKey,
                    HttpStatusCode.TooManyRequests => LlmError.RateLimited,
                    _ => LlmError.Unavailable,
                });
            }

            await using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var json = await JsonDocument.ParseAsync(stream, cancellationToken: timeout.Token);
            var text = read(json.RootElement);

            if (string.IsNullOrWhiteSpace(text))
            {
                logger.LogWarning("O serviço de IA ({Provider}) devolveu uma resposta vazia.", o.ProviderName);
                return LlmResult.Fail(LlmError.Unavailable);
            }

            return LlmResult.Success(text.Trim());
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("O serviço de IA ({Provider}) não respondeu em {Seconds} s.", o.ProviderName, o.TimeoutSeconds);
            return LlmResult.Fail(LlmError.Unavailable);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or KeyNotFoundException
                                       or InvalidOperationException or IndexOutOfRangeException)
        {
            logger.LogWarning(ex, "Falha ao contactar o serviço de IA ({Provider}).", o.ProviderName);
            return LlmResult.Fail(LlmError.Unavailable);
        }
    }

    private static string Url(LlmOptions o, string path) => $"{o.BaseUrl.TrimEnd('/')}/{path}";
}
