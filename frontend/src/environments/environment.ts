/**
 * Produção (site no Firebase Hosting). A API roda no Azure Container Apps (D-136).
 * Ao trocar a URL, troque também o connect-src da CSP no firebase.json (o check:release confere).
 */
export const environment = {
  production: true,
  apiUrl: 'https://meucofrinho-api.wittyflower-631239f5.brazilsouth.azurecontainerapps.io',
};
