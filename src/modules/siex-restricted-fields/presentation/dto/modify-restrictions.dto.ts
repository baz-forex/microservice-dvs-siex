import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsString,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RestrictionRule } from '../../domain';

export class ModifyRestrictionsDto {
  @ApiProperty({ type: [String], example: ['synthetic-field'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  idsCampos!: string[];

  @ApiProperty({ enum: RestrictionRule, enumName: 'RestrictionRule' })
  @IsEnum(RestrictionRule)
  idRegla!: RestrictionRule;

  @ApiProperty({ example: 'synthetic-value' })
  @IsString()
  @IsNotEmpty()
  restriccion!: string;
}
