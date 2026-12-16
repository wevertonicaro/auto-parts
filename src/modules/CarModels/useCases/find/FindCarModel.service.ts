import { inject, injectable } from 'tsyringe'
import { CarModel } from '../../../../shared/infra/typeorm/entities/CarModel'
import { ICarModelRepository } from '../../repositories/ICarModelsRepository'

@injectable()
export class FindCarModelService {
    constructor(
        @inject('CarModelRepository')
        private carModelRepository: ICarModelRepository
    ) {}

    async execute(id?: number, description?: string, carId?: number): Promise<CarModel[]> {
        let carsModels: CarModel[] = []

        if (id) {
            const carModel = await this.carModelRepository.findById(id)

            if (carModel) {
                carsModels.push(carModel)
            }
        } else if (description && carId) {
            carsModels.push(
                await this.carModelRepository.findByCarIdAndDescription(description, carId)
            )
        } else if (description) {
            const carModel = await this.carModelRepository.findByDescription(description)

            if (carModel) {
                carsModels.push(carModel)
            }
        } else if (carId) {
            carsModels = await this.carModelRepository.findByCarId(carId)
        } else {
            carsModels = await this.carModelRepository.find()
        }

        return carsModels
    }
}
