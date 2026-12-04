/**
 * Produção (site no Firebase Hosting). A URL real entra aqui quando a API for publicada.
 * Até lá, `.invalid` é um domínio reservado que nunca existe (RFC 2606): o site não manda
 * e-mail e senha para um domínio de terceiros (meucofrinho.com.br tem outro dono, D-110).
 */
export const environment = {
  production: true,
  apiUrl: 'https://api.meu-cofrinho.invalid',
};
