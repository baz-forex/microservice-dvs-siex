export interface RestriccionSnapshot {
  activo: boolean;
  descripcion: string;
  palabras: readonly string[];
}

export class Restriccion {
  private readonly state: {
    activo: boolean;
    descripcion: string;
    palabras: string[];
  };

  private constructor(snapshot: RestriccionSnapshot) {
    if (!snapshot.descripcion.trim()) {
      throw new Error('Restriction description must not be empty');
    }

    if (snapshot.palabras.some(word => !word.trim())) {
      throw new Error('Restriction words must not be empty');
    }

    this.state = {
      activo: snapshot.activo,
      descripcion: snapshot.descripcion,
      palabras: [...new Set(snapshot.palabras)],
    };
  }

  static rehydrate(snapshot: RestriccionSnapshot): Restriccion {
    return new Restriccion(snapshot);
  }

  get activo(): boolean {
    return this.state.activo;
  }

  get descripcion(): string {
    return this.state.descripcion;
  }

  get palabras(): readonly string[] {
    return [...this.state.palabras];
  }

  has(word: string): boolean {
    return this.state.palabras.includes(word);
  }

  add(word: string): 'added' | 'duplicate' {
    if (!word.trim()) throw new Error('Restriction word must not be empty');
    if (this.has(word)) return 'duplicate';
    this.state.palabras.push(word);
    return 'added';
  }

  remove(word: string): 'removed' | 'missing' {
    const index = this.state.palabras.indexOf(word);
    if (index < 0) return 'missing';
    this.state.palabras.splice(index, 1);
    return 'removed';
  }

  snapshot(): RestriccionSnapshot {
    return {
      activo: this.activo,
      descripcion: this.descripcion,
      palabras: this.palabras,
    };
  }
}
