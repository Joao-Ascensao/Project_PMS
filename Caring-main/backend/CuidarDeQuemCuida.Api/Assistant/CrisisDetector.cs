using System.Globalization;
using System.Text;

namespace CuidarDeQuemCuida.Api.Assistant;

/// <summary>
/// Rede de segurança que não depende do modelo de IA: se a mensagem tiver expressões de risco,
/// a app mostra sempre os contactos de ajuda (112 e SNS 24), mesmo que o serviço de IA falhe.
/// É uma lista simples e vai ter falsos positivos e negativos; não substitui avaliação humana.
/// </summary>
public static class CrisisDetector
{
    private static readonly string[] Expressions =
    [
        "suicid",
        "matar-me", "matar me", "me matar",
        "tirar a minha vida", "tirar a propria vida", "por fim a vida", "acabar com a minha vida",
        "acabar com tudo", "nao quero viver", "nao quero continuar a viver", "quero morrer",
        "nao aguento mais viver", "melhor estar morta", "melhor estar morto",
        "fazer-me mal", "fazer mal a mim", "magoar-me", "cortar-me", "autolesao", "auto-lesao",
        "fazer mal a ele", "fazer mal a ela", "vou fazer-lhe mal", "bater-lhe",
    ];

    public static bool IsCrisis(string text)
    {
        var normalized = Normalize(text);
        return Expressions.Any(normalized.Contains);
    }

    private static string Normalize(string text)
    {
        var decomposed = text.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) builder.Append(c);
        }

        return builder.ToString().Normalize(NormalizationForm.FormC);
    }
}
