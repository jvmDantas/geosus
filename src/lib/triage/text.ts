export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const CPF = /\b\d{3}[.\s]?\d{3}[.\s]?\d{3}[-.\s]?\d{2}\b/g;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const TELEFONE = /(\+?55\s?)?(\(?\d{2}\)?\s?)?9?\d{4}[-.\s]?\d{4}\b/g;

export function removerDadosPessoais(texto: string): string {
  return texto
    .replace(EMAIL, "[removido]")
    .replace(CPF, "[removido]")
    .replace(TELEFONE, "[removido]");
}
