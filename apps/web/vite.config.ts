import { defineConfig } from 'vite';
import { WebBuildConfig } from './config/web-build-config.ts';

export default defineConfig(({ command, mode }) => WebBuildConfig.create(command, mode));
