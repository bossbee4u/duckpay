import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import EditProfileForm from './edit-profile-form'
import ChangePasswordForm from './change-password-form'

export default function AccountGrid() {
  return (
    <div className='max-w-2xl space-y-6'>
      <Card>
        <CardHeader className='pb-4'>
          <CardTitle className='text-base'>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <EditProfileForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className='pb-4'>
          <CardTitle className='text-base'>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  )
}
