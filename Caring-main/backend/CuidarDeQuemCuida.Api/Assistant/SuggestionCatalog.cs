using System.Text.RegularExpressions;
using CuidarDeQuemCuida.Api.Contracts;

namespace CuidarDeQuemCuida.Api.Assistant;

/// <summary>
/// Pausas de descompressão que o assistente pode propor (RF5). Os ids têm de coincidir com
/// mobile/src/data/exercises.ts, que tem os passos de cada exercício.
/// </summary>
public static partial class SuggestionCatalog
{
    public static readonly IReadOnlyList<SuggestionDto> All =
    [
        new("respiracao", "Respiração calma", "2 minutos · ajuda a abrandar"),
        new("grounding", "Exercício 5-4-3-2-1", "3 minutos · voltar ao momento presente"),
        new("alongamento", "Soltar os ombros", "3 minutos · aliviar a tensão do corpo"),
        new("escrita", "Escrever o que pesa", "5 minutos · tirar as preocupações da cabeça"),
    ];

    public static SuggestionDto? Find(string? id) =>
        id is null ? null : All.FirstOrDefault(s => s.Id == id);

    /// <summary>Linhas para o prompt, no formato que o modelo deve usar.</summary>
    public static string PromptList() => string.Join('\n', All.Select(s => $"[[sugestao:{s.Id}]] {s.Title}, {s.Description}."));

    /// <summary>
    /// Retira da resposta do modelo a etiqueta [[sugestao:id]] (e blocos de raciocínio, se vierem)
    /// e devolve o texto limpo e o id da primeira sugestão válida.
    /// </summary>
    public static (string Text, string? SuggestionId) Extract(string raw)
    {
        var text = ThinkBlock().Replace(raw, "");

        string? suggestionId = null;
        foreach (Match match in Tag().Matches(text))
        {
            var id = match.Groups[1].Value.ToLowerInvariant();
            if (Find(id) is not null)
            {
                suggestionId = id;
                break;
            }
        }

        text = Tag().Replace(text, "");
        text = text.Replace("**", "");
        text = ExtraBlankLines().Replace(text, "\n\n").Trim();
        return (text, suggestionId);
    }

    [GeneratedRegex(@"\[\[\s*sugest[aã]o\s*:\s*([a-zA-Z0-9-]+)\s*\]\]", RegexOptions.IgnoreCase)]
    private static partial Regex Tag();

    [GeneratedRegex(@"<think>.*?</think>", RegexOptions.Singleline | RegexOptions.IgnoreCase)]
    private static partial Regex ThinkBlock();

    [GeneratedRegex(@"\n{3,}")]
    private static partial Regex ExtraBlankLines();
}
