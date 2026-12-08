import { Config } from '@remotion/cli/config';

// Liviano para no saturar la PC: un solo proceso de render y menos calidad de imagen intermedia.
Config.setConcurrency(1);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(80);
Config.setCodec('h264');
