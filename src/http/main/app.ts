import cors from 'cors'
import 'dotenv/config'
import express, { Application, NextFunction, Request, Response } from 'express'
import 'express-async-errors'
import morgan from 'morgan'
import 'reflect-metadata'
import swaggerUiExpress, { SwaggerUiOptions } from 'swagger-ui-express'
import { config } from '../../config/api'
import '../../shared/container'
import { connectMongo } from '../../shared/infra/mongodb'
import { dataBaseConnection } from '../../shared/infra/typeorm/database/dataSource'
import { logger } from '../../shared/utils/logger'
import jsonSwagger from '../../shared/utils/swagger/swagger'
import AppError from '../error/AppError'
import { router } from '../routes'

export class App {
    public app: Application

    constructor(private port?: number | string) {
        this.app = express()
        this.init()
    }

    private async init() {
        this.setupExpress()
        this.setupRoutes()
        this.errors()
        await this.dataBase()
    }

    private setupExpress() {
        this.app.set('port', config.SERVER.PORT || this.port || 3001)
        this.app.use(express.json())
        this.app.use(express.urlencoded({ extended: true }))
        this.app.use(
            morgan('combined', {
                stream: {
                    write: (message: string) => {
                        logger.info(message)
                    },
                },
            })
        )
        this.app.use(
            cors({
                origin:
                    config.SERVER.BASEPATH === '/api'
                        ? Array.isArray(config.ALLOW_DOMAINS)
                            ? config.ALLOW_DOMAINS.filter(
                                  (domain): domain is string => typeof domain === 'string'
                              )
                            : config.ALLOW_DOMAINS
                        : '*',
            })
        )
    }

    
    private setupRoutes() {
        const swaggerDoc = jsonSwagger

        const optionsSwagger: SwaggerUiOptions = {
            explorer: false,
            customSiteTitle: config.SERVER.DESCRIPTION,
            swaggerOptions: {
                docExpansion: 'none',
                filter: true,
                layout: 'BaseLayout',
                operationsSorter: 'method',
                tagsSorter: 'alpha',
            },
        }

        this.app.use(
            '/docs',
            swaggerUiExpress.serve,
            swaggerUiExpress.setup(swaggerDoc, optionsSwagger)
        )

        // this.app.use(
        //     express.raw({
        //         type: '*/*',
        //         limit: '10mb',
        //         inflate: true,
        //     })
        // )

        this.app.use(config.SERVER.BASEPATH, router)
    }


    private errors() {
        this.app.use((err: any, req: Request, res: Response, next: NextFunction) => {
            logger.error(err.message)
            if (err instanceof AppError) {
                res.status(err.statusCode).json({ message: err.message })
            } else {
                res.status(500).json({
                    status: 'error',
                    message: `Internal server error - ${err.message}`,
                })
            }

            if (res.statusCode >= 400) {
                logger.error(`[Server Error ${res.statusCode}] ${err.message}`, {
                    statusCode: res.statusCode,
                    path: req.path,
                    method: req.method,
                    stack: err.stack,
                });
            } else {
                logger.warn(`[Server Error ${res.statusCode}] ${err.message}`, {
                    statusCode: res.statusCode,
                    path: req.path,
                    method: req.method,
                    stack: err.stack,
                });
            }

            next()
        })
    }

    private async dataBase() {
        await dataBaseConnection
            .initialize()
            .then(() => {
                console.log('Banco de dados conectado com sucesso')
            })
            .catch((error: Error) => {
                console.error('Erro ao conectar ao banco de dados:', error)
                throw new AppError(`Não foi possível conectar ao banco!\nMotivo: ${error.message}`)
            })

        try {
            const mongo = await connectMongo()
            console.log(`MongoDB conectado com sucesso ao banco`)
        } catch (mongoError: any) {
            console.error('MongoDB Falha ao conectar:', mongoError)
            throw new AppError(
                `Não foi possível conectar ao MongoDB!\nMotivo: ${mongoError.message}`
            )
        }
    }

    public start() {
        this.app.listen(this.app.get('port'), () => {
            console.log(
                `${config.SERVER.NAME}, rodando na porta ${this.app.get('port')} e processo ${
                    process.pid
                }`
            )
        })
    }
}
