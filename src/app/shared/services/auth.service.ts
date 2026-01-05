import { Injectable } from '@angular/core';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { Router } from '@angular/router';
import { Observable, from, of, throwError } from 'rxjs';
import { switchMap, catchError, map } from 'rxjs/operators';
import { User } from '../interfaces/user.interface';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  public currentUser$: Observable<User | null>;

  constructor(
    private auth: AngularFireAuth, 
    private firestore: AngularFirestore, 
    private router: Router
  ) {
    this.currentUser$ = this.auth.authState.pipe(
      switchMap(user => {
        if (user) {
          return this.firestore.doc<User>(`users/${user.uid}`).valueChanges().pipe(
            map(userData => userData || null)
          );
        } else {
          return of(null);
        }
      })
    );
  }
  
  async cadastro(name: string, email: string, password: string, role: 'admin' | 'user' = 'user'): Promise<void> {
    try {
      const credential = await this.auth.createUserWithEmailAndPassword(email, password);
      
      if (credential.user) {
        const uid = credential.user.uid;
        
        const userData: User = {
          id: uid,
          name: name,
          email: email,
          role: role,
          created_at: new Date()
        };

        await this.firestore.doc(`users/${uid}`).set(userData);
        
        this.router.navigate(['/home']);
      }
    } catch (error: any) {
      console.error('Erro no cadastro:', error);
      throw this.tratarErro(error);
    }
  }

  async login(email: string, password: string): Promise<void> {
    try {
      const credential = await this.auth.signInWithEmailAndPassword(email, password);
      
      if (credential.user) {
        this.router.navigate(['/home']);
      }
    } catch (error: any) {
      console.error('Erro no login:', error);
      throw this.tratarErro(error);
    }
  }

  async redefinirSenha(email: string): Promise<void> {
    try {
      await this.auth.sendPasswordResetEmail(email);
    } catch (error: any) {
      console.error('Erro ao enviar e-mail de redefinição:', error);
      throw this.tratarErro(error);
    }
  }

  async logout(): Promise<void> {
    try {
      await this.auth.signOut();
      this.router.navigate(['/login']);
    } catch (error: any) {
      console.error('Erro no logout:', error);
      throw error;
    }
  }

  getUserData(): Observable<User | null> {
    return this.currentUser$;
  }

  getCurrentUserId(): Observable<string | null> {
    return this.auth.authState.pipe(
      map(user => user ? user.uid : null)
    );
  }

  isAuthenticated(): Observable<boolean> {
    return this.auth.authState.pipe(
      map(user => !!user)
    );
  }

  async updateUserData(userId: string, data: Partial<User>): Promise<void> {
    try {
      await this.firestore.doc(`users/${userId}`).update(data);
    } catch (error: any) {
      console.error('Erro ao atualizar dados do usuário:', error);
      throw error;
    }
  }

  getUserById(userId: string): Observable<User | undefined> {
    return this.firestore.doc<User>(`users/${userId}`).valueChanges();
  }
  private tratarErro(error: any): Error {
    let mensagem = 'Ocorreu um erro. Tente novamente.';
    
    switch (error.code) {
      case 'auth/email-already-in-use':
        mensagem = 'Este e-mail já está em uso.';
        break;
      case 'auth/invalid-email':
        mensagem = 'E-mail inválido.';
        break;
      case 'auth/weak-password':
        mensagem = 'A senha deve ter pelo menos 6 caracteres.';
        break;
      case 'auth/user-not-found':
        mensagem = 'Usuário não encontrado.';
        break;
      case 'auth/wrong-password':
        mensagem = 'Senha incorreta. Tente novamente.';
        break;
      case 'auth/invalid-credential':
        mensagem = 'E-mail ou senha incorretos. Verifique seus dados.';
        break;
      case 'auth/too-many-requests':
        mensagem = 'Muitas tentativas. Tente novamente mais tarde.';
        break;
      case 'auth/user-disabled':
        mensagem = 'Esta conta foi desativada.';
        break;
    }
    
    return new Error(mensagem);
  }
}
