/**
 * App Android em desenvolvimento, falando com a API local (`mvn spring-boot:run`).
 * `localhost:8080` do aparelho chega ao computador pelo `adb reverse` (o `npm run android:dev` já faz),
 * no emulador e no celular ligado no USB. Não dá para usar o IP da rede (10.0.2.2, 192.168...):
 * no Android 17 isso exige a permissão ACCESS_LOCAL_NETWORK (D-099).
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8080',
};
