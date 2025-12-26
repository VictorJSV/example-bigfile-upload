const express = require('express');
/* const AWS = require('aws-sdk'); */
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const port = 4000;

// Middleware para analizar el cuerpo de las solicitudes
app.use(express.json()); // Para solicitudes con cuerpo en formato JSON
app.use(express.urlencoded({ extended: true })); // Para solicitudes con datos de formularios

/**
 * Existen varias formas de subir archivos con multer y AWS S3:
 * 1. Subida directa de archivos grandes usando streams.
 * 2. Subida de partes de archivos (chunked upload) usando streams.
 * 3. Subida de archivos pequeños cargándolos completamente en memoria.
 * 4. Subida de archivos pequeños almacenándolos temporalmente en disco.
 * 
 * En este ejemplo, implementamos las dos primeras opciones para manejar archivos grandes.
 */

// Configuración de AWS S3
/* const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
}); */

// Configuración de multer para almacenar archivos en disco temporalmente
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const tempDir = path.join(__dirname, 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir);
      }
      cb(null, tempDir);
    },
    filename: (req, file, cb) => {
      cb(null, `${uuidv4()}-${file.originalname}`);
    },
  }),
});

// Función para guardar archivos localmente en lugar de subirlos a S3
const uploadToLocal = async (filePath, fileName, key) => {
  const uploadsDir = path.join(__dirname, 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
  }

  // Crear una carpeta con el nombre del archivo dentro de 'uploads'
  const fileDir = path.join(uploadsDir, fileName);

  // Verificar si el archivo original ya existe como un archivo en lugar de un directorio
  if (fs.existsSync(fileDir) && !fs.lstatSync(fileDir).isDirectory()) {
    throw new Error(`La ruta ${fileDir} ya existe como un archivo, no como un directorio.`);
  }

  // Crear la carpeta si no existe
  if (!fs.existsSync(fileDir)) {
    fs.mkdirSync(fileDir);
  }

  const destinationPath = path.join(fileDir, key);

  // Verificar si el archivo temporal existe antes de copiarlo
  if (!fs.existsSync(filePath)) {
    throw new Error(`El archivo temporal no existe: ${filePath}`);
  }

  fs.copyFileSync(filePath, destinationPath);

  return { message: 'Chunk guardado localmente', path: destinationPath };
};

const uploadToS3 = async (filePath, key) => {
  const fileStream = fs.createReadStream(filePath);
  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: key,
    Body: fileStream,
  };
  return s3.upload(params).promise();
};

// Función para eliminar archivos temporales
const deleteTempFile = (filePath) => {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
};

// Middleware to validate chunk integrity
const validateChunkHash = (req, res, next) => {
  const { hash } = req.body;
  console.log('Validating chunk hash:', req.body);
  const fileBuffer = fs.readFileSync(req.file.path);
  const calculatedHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  if (calculatedHash !== hash) {
    return res.status(400).json({ message: 'Chunk hash mismatch' });
  }

  next();
};

const assembleFileFromChunks = (originalFileName) => {
  if (!originalFileName) {
    return res.status(400).json({ message: 'Missing required parameter: originalFileName' });
  }

  const fileDir = path.join(__dirname, 'uploads', originalFileName);
  const outputFilePath = path.join(__dirname, 'uploads', `${originalFileName}`);

  if (!fs.existsSync(fileDir)) {
    return res.status(400).json({ message: `Directory for file ${originalFileName} does not exist` });
  }

  try {
    const writeStream = fs.createWriteStream(outputFilePath);

    // Ordenar los chunks por su índice
    // Asumiendo que los chunks están nombrados como 'chunk-0', 'chunk-1', etc.
    const chunkFiles = fs.readdirSync(fileDir).sort((a, b) => {
      const getChunkIndex = (fileName) => {
        const match = fileName.match(/chunk-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      };

      return getChunkIndex(a) - getChunkIndex(b);
    });

    for (const chunkFile of chunkFiles) {
      const chunkPath = path.join(fileDir, chunkFile);
      const chunkData = fs.readFileSync(chunkPath);
      writeStream.write(chunkData);

      // Eliminar el chunk después de escribirlo
      fs.unlinkSync(chunkPath);
    }

    writeStream.end();

    // Eliminar la carpeta después de ensamblar el archivo
    fs.rmdirSync(fileDir);

    /* writeStream.on('finish', () => {
      res.status(200).json({ message: 'File assembled successfully', filePath: outputFilePath });
    });

    writeStream.on('error', (error) => {
      console.error('Error assembling file:', error);
      res.status(500).json({ message: 'Error assembling file', error });
    }); */
  } catch (error) {
    console.error('Error during file assembly:', error);
    /* res.status(500).json({ message: 'Error during file assembly', error }); */
  }
}

// Endpoint para subir un archivo completo
app.post('/upload-file', upload.single('file'), async (req, res) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: 'No file received' });
  }

  try {
    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir);
    }

    const destinationPath = path.join(uploadsDir, file.originalname);
    
    // Mover el archivo de la carpeta temporal a la carpeta de uploads
    fs.copyFileSync(file.path, destinationPath);
    
    // Eliminar el archivo temporal
    deleteTempFile(file.path);

    res.status(200).json({ 
      message: 'File uploaded successfully', 
      fileName: file.originalname,
      filePath: destinationPath,
      size: file.size
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ message: 'Error uploading file', error: error.message });
  }
});

app.post('/upload-chunk', upload.single('chunk'), async (req, res) => {
  const { index, fileName, total } = req.body;
  const chunk = req.file;

  if (!chunk) {
    return res.status(400).json({ message: 'No chunk file received' });
  }

  console.log('Received chunk index:', index);
  try {
    const key = `${uuidv4()}-chunk-${index}`;
    const data = await uploadToLocal(chunk.path, fileName, key);

    deleteTempFile(chunk.path);

    if (Number(index) + 1 === Number(total)) {
      assembleFileFromChunks(fileName);
    }

    res.status(200).json({ message: 'Chunk uploaded successfully', data });
  } catch (error) {
    console.error('Error uploading chunk:', error);
    res.status(500).json({ message: 'Error uploading chunk', error });
  }
});

// Middleware CORS actualizado para manejar todas las solicitudes y preflight
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*'); // Permitir solicitudes desde el frontend
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS'); // Métodos permitidos
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization'); // Encabezados permitidos

  // Manejar solicitudes preflight
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// Iniciar el servidor
app.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
  // Eliminar la carpeta 'uploads' al iniciar el servidor si existe
  const uploadsDir = path.join(__dirname, 'temp');
  if (fs.existsSync(uploadsDir)) {
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    console.log('Carpeta "uploads" eliminada.');
  }
});