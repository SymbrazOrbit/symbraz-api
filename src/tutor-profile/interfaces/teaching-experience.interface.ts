import { DeliveryMode } from '../enums/delivery-mode.enum';

export interface ITeachingExperience {
  subjects: string[];
  deliveryModes: DeliveryMode[];
  learnerCount: number;
  successStories: string[];
}
