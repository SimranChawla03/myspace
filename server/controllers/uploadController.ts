import type { Response, NextFunction } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const hasCloudinary =
  Boolean(env.cloudinaryCloudName) &&
  Boolean(env.cloudinaryApiKey) &&
  Boolean(env.cloudinaryApiSecret);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

export async function uploadFile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) throw new AppError('No file provided', 400);

    if (hasCloudinary) {
      const b64 = file.buffer.toString('base64');
      const dataUri = `data:${file.mimetype};base64,${b64}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: `myspace/${req.userId}`,
        resource_type: 'auto',
      });
      res.json({ url: result.secure_url, name: file.originalname, storage: 'cloudinary' });
      return;
    }

    // Safe fallback for local development without Cloudinary credentials
    const b64 = file.buffer.toString('base64');
    const dataUri = `data:${file.mimetype};base64,${b64}`;
    res.json({ url: dataUri, name: file.originalname, storage: 'inline-dev' });
  } catch (err) {
    next(err);
  }
}
