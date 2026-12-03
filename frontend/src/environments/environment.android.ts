/**
 * App Android em desenvolvimento, falando com a API local (`mvn spring-boot:run`).
 * 10.0.2.2 é o "localhost do computador" visto de dentro do emulador.
 * Celular físico na mesma rede: troque pelo IP do computador (ex.: http://192.168.0.10:8080).
 */
export const environment = {
  production: false,
  apiUrl: 'http://10.0.2.2:8080',
};
