import 'source-map-support/register';
import esbuild from 'esbuild';

const run = async () => {
  try {
    await esbuild.build({
      bundle: true,
      minify: false,
      sourcemap: true,
      sourcesContent: false,
      keepNames: true,
      external: [
        'pg-native',
        '@aws-sdk/*',
        'class-validator',
        'class-transformer',
        '@nestjs/microservices',
        '@nestjs/platform-express',
        '@nestjs/websockets',
      ],
      define: {
        'require.resolve': 'undefined',
      },
      platform: 'node',
      entryPoints: ['./src/handler.ts'],
      outdir: './dist',
      target: 'node24',
    });

    console.log('Build successful');
    process.exit(0);
  } catch (error) {
    console.log('Build failed');
    console.error(error);
    process.exit(1);
  }
};

run();
