// Node.js puro. Comprueba contratos estáticos, NO reemplaza pruebas HTTP ni compilación.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=(path)=>readFileSync(join(root,path),'utf8');
const api=read('apps/android/app/src/main/java/com/example/proyecto9no/data/api/SinertegiaApi.kt');
const repo=read('apps/android/app/src/main/java/com/example/proyecto9no/data/repository/SinertegiaRepository.kt');
const androidManifest=read('apps/android/app/src/main/AndroidManifest.xml');
const moduleFile=read('apps/api/src/app.module.ts');
const mobileAuth=[
 read('apps/api/src/mobile/client-mobile-auth.controller.ts'),
 read('apps/api/src/mobile/client-mobile-session.service.ts'),
].join('\n');
let failed=0,passed=0;
const check=(name,ok)=>{console.log(`${ok?'OK':'FALLA'}: ${name}`); if(ok)passed++;else failed++;};
check('Android declara INTERNET',androidManifest.includes('android.permission.INTERNET'));
check('Android usa BuildConfig para base URL',api.includes('BuildConfig.API_BASE_URL'));
check('Android sin mock token',!repo.includes('mock_test_token')&&!repo.includes('mockProjects()'));
check('Android no convierte fallos HTTP en éxitos',repo.includes('throw ApiHttpException(code(), message)')&&!repo.includes('Result.success('));
check('Web no alterada por comprobador',existsSync(join(root,'apps/web/package.json')));
check('Nuevo login móvil registrado',moduleFile.includes('ClientMobileAuthController'));
check('Login móvil real protegido por contraseña',mobileAuth.includes('argon2.verify'));
check('Recuperación móvil disponible',read('apps/api/src/clients/client-password-recovery.controller.ts').includes('mobile-forgot'));
const mustContain=[
 'client-auth/activate','client-auth/mobile/login','client-auth/mobile/refresh',
 'client-auth/mobile/logout','client-auth/password/mobile-forgot',
 'client/me','client/projects','client/deliverables','client/requests','client/meetings',
 'client/meetings/{id}/accept-alternative',
];
for(const path of mustContain)check(`Retrofit ruta ${path}`,api.includes(`"${path}"`));
check('API NestJS tiene prefijo global',read('apps/api/src/main.ts').includes('setGlobalPrefix("api/v1")'));
console.log(`\nVerificaciones estáticas: ${passed} correctas, ${failed} fallidas.`);
if(failed)process.exitCode=1;
